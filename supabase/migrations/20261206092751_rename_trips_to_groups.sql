-- Rename trips -> groups. The product concept is a lasting friend group that
-- plans several trips over time, not a single trip. The production tables
-- are still empty, so renaming now is free.
--
-- The earlier migrations stay unchanged (already applied); this migration
-- renames tables, the trip_id columns, indexes, constraints, policies and
-- helper functions. `invites` keeps its name.
--
-- Function bodies are stored as text and do not follow table renames, so the
-- three helper functions are recreated with the new names, every policy that
-- used them is recreated, and the old helpers are dropped.

-- ---------------------------------------------------------------------------
-- Tables and columns. Grants (including column-level grants) follow the
-- renamed objects; they are re-asserted at the end of this file.
-- ---------------------------------------------------------------------------
alter table public.trips rename to groups;
alter table public.trip_members rename to group_members;
alter table public.group_members rename column trip_id to group_id;
alter table public.invites rename column trip_id to group_id;

-- ---------------------------------------------------------------------------
-- Constraints (renaming a pkey constraint also renames its index) and indexes.
-- ---------------------------------------------------------------------------
alter table public.groups rename constraint trips_created_by_fkey to groups_created_by_fkey;
alter table public.groups rename constraint trips_currency_check to groups_currency_check;
alter table public.groups rename constraint trips_max_days_check to groups_max_days_check;
alter table public.groups rename constraint trips_max_days_ge_min_days to groups_max_days_ge_min_days;
alter table public.groups rename constraint trips_min_days_check to groups_min_days_check;
alter table public.groups rename constraint trips_min_participants_check to groups_min_participants_check;
alter table public.groups rename constraint trips_name_check to groups_name_check;
alter table public.groups rename constraint trips_pkey to groups_pkey;

alter table public.group_members rename constraint trip_members_pkey to group_members_pkey;
alter table public.group_members rename constraint trip_members_role_check to group_members_role_check;
alter table public.group_members rename constraint trip_members_trip_id_fkey to group_members_group_id_fkey;
alter table public.group_members rename constraint trip_members_user_id_fkey to group_members_user_id_fkey;

alter table public.invites rename constraint invites_trip_id_fkey to invites_group_id_fkey;

alter index public.trip_members_user_id_idx rename to group_members_user_id_idx;
alter index public.trip_members_one_owner_idx rename to group_members_one_owner_idx;
alter index public.invites_trip_id_idx rename to invites_group_id_idx;

-- ---------------------------------------------------------------------------
-- New helper functions: same semantics and attributes as the old ones
-- (security definer, empty search_path, stable, execute only for
-- authenticated).
-- ---------------------------------------------------------------------------

-- Is the current user a member (owner or plain member) of this group?
create function private.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = p_group_id
      and user_id = (select auth.uid())
  );
$$;

revoke execute on function private.is_group_member (uuid) from public, anon;
grant execute on function private.is_group_member (uuid) to authenticated;

-- Is the current user specifically the owner of this group?
create function private.is_group_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = p_group_id
      and user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke execute on function private.is_group_owner (uuid) from public, anon;
grant execute on function private.is_group_owner (uuid) to authenticated;

-- Does the current user share at least one group with p_user_id?
create function private.shares_group_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = (select auth.uid())
      and b.user_id = p_user_id
  );
$$;

revoke execute on function private.shares_group_with (uuid) from public, anon;
grant execute on function private.shares_group_with (uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Policies: drop every policy (they depend on the old helpers) and recreate
-- with identical logic under the new names.
-- ---------------------------------------------------------------------------
drop policy profiles_select on public.profiles;
drop policy trips_select on public.groups;
drop policy trips_update on public.groups;
drop policy trips_delete on public.groups;
drop policy trip_members_select on public.group_members;
drop policy trip_members_delete on public.group_members;
drop policy invites_select on public.invites;
drop policy invites_insert on public.invites;
drop policy invites_update on public.invites;
drop policy invites_delete on public.invites;

create policy profiles_select on public.profiles
for select to authenticated
using (
  id = (select auth.uid())
  or private.shares_group_with (id)
);

create policy groups_select on public.groups
for select to authenticated
using (private.is_group_member (id));

create policy groups_update on public.groups
for update to authenticated
using (private.is_group_owner (id))
with check (private.is_group_owner (id));

create policy groups_delete on public.groups
for delete to authenticated
using (private.is_group_owner (id));

create policy group_members_select on public.group_members
for select to authenticated
using (private.is_group_member (group_id));

create policy group_members_delete on public.group_members
for delete to authenticated
using (
  (
    user_id = (select auth.uid())
    and role <> 'owner'
  )
  or (
    private.is_group_owner (group_id)
    and user_id <> (select auth.uid())
  )
);

create policy invites_select on public.invites
for select to authenticated
using (private.is_group_owner (group_id));

create policy invites_insert on public.invites
for insert to authenticated
with check (
  private.is_group_owner (group_id)
  and created_by = (select auth.uid())
);

create policy invites_update on public.invites
for update to authenticated
using (private.is_group_owner (group_id))
with check (private.is_group_owner (group_id));

create policy invites_delete on public.invites
for delete to authenticated
using (private.is_group_owner (group_id));

-- Old helpers are no longer referenced by any policy.
drop function private.is_trip_member (uuid);
drop function private.is_trip_owner (uuid);
drop function private.shares_trip_with (uuid);

-- ---------------------------------------------------------------------------
-- Re-assert the column-level grants on the renamed objects (idempotent).
-- The signup hook only uses invites.token/revoked_at/expires_at, so it is
-- unaffected by the rename.
-- ---------------------------------------------------------------------------
grant select, delete on public.groups to authenticated;
grant update (name, currency, min_days, max_days, min_participants) on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant insert (group_id, expires_at) on public.invites to authenticated;
