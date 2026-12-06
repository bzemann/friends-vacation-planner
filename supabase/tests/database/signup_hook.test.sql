-- Tests for public.before_user_created_hook (invite-only signup gate).
begin;

select plan(19);

insert into public.allowlist (email) values ('carol@example.com');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000000', '99999999-9999-9999-9999-999999999999',
  'authenticated', 'authenticated', 'owner-hook@example.com', 'x', now(), '{}', '{}', now(), now()
);

insert into public.groups (id, name, created_by)
values ('99999999-0000-0000-0000-000000000001', 'Hook trip', '99999999-9999-9999-9999-999999999999');

insert into public.invites (group_id, token, expires_at, revoked_at, created_at) values
  ('99999999-0000-0000-0000-000000000001', 'valid-token', now() + interval '7 days', null, now()),
  ('99999999-0000-0000-0000-000000000001', 'expired-token', now() - interval '1 day', null, now() - interval '5 days'),
  ('99999999-0000-0000-0000-000000000001', 'revoked-token', now() + interval '7 days', now(), now());

create function pg_temp.ev(p_email text, p_meta jsonb) returns jsonb
language sql as $$
  select jsonb_build_object('user', jsonb_build_object('email', p_email, 'user_metadata', p_meta));
$$;

select is(public.before_user_created_hook(pg_temp.ev('carol@example.com', '{}')), '{}'::jsonb, 'allowlisted email is allowed');
select is(public.before_user_created_hook(pg_temp.ev('Carol@Example.COM', '{}')), '{}'::jsonb, 'allowlisted email in mixed case is allowed');

select is(
  public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{}')),
  '{"error": {"http_code": 403, "message": "Signup is invite-only."}}'::jsonb,
  'unknown email is rejected with the 403 object'
);

select is(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": "valid-token"}')), '{}'::jsonb, 'unknown email with valid invite token is allowed');

select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": "expired-token"}')) ? 'error', 'expired invite is rejected');
select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": "revoked-token"}')) ? 'error', 'revoked invite is rejected');
select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": "nope"}')) ? 'error', 'unknown token is rejected');
select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": 123}')) ? 'error', 'numeric token is rejected');
select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": {"a": 1}}')) ? 'error', 'object token is rejected');
select ok(public.before_user_created_hook(pg_temp.ev('stranger@example.com', '{"invite_token": ""}')) ? 'error', 'empty token is rejected');

select lives_ok(
  $$select public.before_user_created_hook('{"user": {"email": "stranger@example.com"}}'::jsonb)$$,
  'missing user_metadata does not raise'
);
select ok(public.before_user_created_hook('{"user": {"email": "stranger@example.com"}}'::jsonb) ? 'error', 'missing user_metadata is rejected');
select ok(public.before_user_created_hook('{}'::jsonb) ? 'error', 'missing user is rejected');
select ok(public.before_user_created_hook('{"user": {"email": null, "user_metadata": "x"}}'::jsonb) ? 'error', 'null email and non-object user_metadata are rejected');

select ok(not has_function_privilege('anon', 'public.before_user_created_hook(jsonb)', 'execute'), 'anon cannot execute');
select ok(not has_function_privilege('authenticated', 'public.before_user_created_hook(jsonb)', 'execute'), 'authenticated cannot execute');
select ok(not has_function_privilege('public', 'public.before_user_created_hook(jsonb)', 'execute'), 'PUBLIC cannot execute');
select ok(has_function_privilege('supabase_auth_admin', 'public.before_user_created_hook(jsonb)', 'execute'), 'supabase_auth_admin can execute');
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid = 'public.before_user_created_hook(jsonb)'::regprocedure),
  'function is security definer with empty search_path'
);

select * from finish();
rollback;
