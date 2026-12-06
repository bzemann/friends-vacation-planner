-- RPCs for friend groups: create a group, join via invite token, and look up
-- invite info before joining. groups/group_members have no insert grant, so
-- these security definer functions are the only way to create or join a
-- group. Each requires an authenticated caller and is executable only by
-- `authenticated`.

-- Create a group; the caller becomes its owner. The name is trimmed; an
-- invalid name (empty or over 100 chars) is rejected by the table's check
-- constraint (23514).
create function public.create_group(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  insert into public.groups (name, created_by)
  values (trim(p_name), v_uid)
  returning id into v_id;

  insert into public.group_members (group_id, user_id, role)
  values (v_id, v_uid, 'owner');

  return v_id;
end;
$$;

revoke execute on function public.create_group (text) from public, anon;
grant execute on function public.create_group (text) to authenticated;

-- Join a group with an invite token (valid = not revoked, not expired).
-- Joining twice is a no-op; an owner joining their own group stays owner.
-- Returns the group id.
create function public.join_group(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select i.group_id into v_group_id
  from public.invites i
  where i.token = p_token
    and i.revoked_at is null
    and i.expires_at > now()
  -- Lock the invite row so a concurrent revocation waits for this join, or,
  -- if it committed first, revoked_at is re-checked on the updated row.
  for share of i;

  if v_group_id is null then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group_id;
end;
$$;

revoke execute on function public.join_group (text) from public, anon;
grant execute on function public.join_group (text) to authenticated;

-- Look up what an invite is for (group name and expiry) so the join page can
-- show it before joining. One row for a valid invite, none otherwise. Exposes
-- neither the creator nor other members.
create function public.get_invite_info(p_token text)
returns table (group_id uuid, group_name text, expires_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  return query
  select g.id, g.name, i.expires_at
  from public.invites i
  join public.groups g on g.id = i.group_id
  where i.token = p_token
    and i.revoked_at is null
    and i.expires_at > now();
end;
$$;

revoke execute on function public.get_invite_info (text) from public, anon;
grant execute on function public.get_invite_info (text) to authenticated;

-- When an owner removes another member, revoke all active invite links of
-- that group, so the removed person cannot rejoin with an old link. A member
-- leaving by themself does not revoke anything. Skipped when the whole group
-- is being deleted (the cascade removes the members after the group row is
-- gone) and when there is no authenticated caller (e.g. profile deletion).
-- Runs as the caller (security invoker): the owner already has the update
-- (revoked_at) grant and the owner RLS policy on invites. Triggers need no
-- EXECUTE grant for the caller, so execute is revoked from everyone.
create function private.revoke_invites_on_member_removal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
    and old.user_id <> (select auth.uid())
    and exists (select 1 from public.groups where id = old.group_id)
  then
    update public.invites
    set revoked_at = now()
    where group_id = old.group_id
      and revoked_at is null;
  end if;
  return old;
end;
$$;

revoke execute on function private.revoke_invites_on_member_removal () from public, anon, authenticated;

create trigger revoke_invites_on_member_removal
after delete on public.group_members
for each row
execute function private.revoke_invites_on_member_removal ();
