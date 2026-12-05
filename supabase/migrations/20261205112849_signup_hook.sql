-- Invite-only signup gate: the official Supabase "before user created" auth
-- hook. Supabase Auth calls it for every signup, whatever the method (magic
-- link, OTP, password, OAuth), before the user row is created. Existing users
-- are not affected: signing in does not create a user, so the hook is not
-- called.
--
-- A signup is allowed if the email is on public.allowlist, or if the signup
-- carries a valid invite token in user_metadata.invite_token (matching a
-- non-revoked, non-expired row in public.invites). Otherwise Auth receives
-- a 403 error object and refuses the signup.
--
-- The function lives in `public` because that is where the dashboard hook
-- picker reliably lists it. No API role can execute it: only
-- supabase_auth_admin (the role Auth runs hooks as). It is security definer
-- and owned by postgres, so it reads the tables itself and supabase_auth_admin
-- needs no table grants. It never raises on malformed input.

create function public.before_user_created_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_token jsonb;
begin
  v_email := lower(event -> 'user' ->> 'email');

  if v_email is not null and exists (
    select 1 from public.allowlist where email = v_email
  ) then
    return '{}'::jsonb;
  end if;

  v_token := event -> 'user' -> 'user_metadata' -> 'invite_token';

  if jsonb_typeof(v_token) = 'string' and exists (
    select 1
    from public.invites
    where token = (v_token #>> '{}')
      and revoked_at is null
      and expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error',
    jsonb_build_object('http_code', 403, 'message', 'Signup is invite-only.')
  );
end;
$$;

revoke execute on function public.before_user_created_hook (jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created_hook (jsonb) to supabase_auth_admin;
