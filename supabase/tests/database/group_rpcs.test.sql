-- Tests for create_group, join_group, get_invite_info (+ rename hygiene).
--   alice = a1111111-..., bob = b2222222-...
begin;

select plan(55);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at
) values
  ('00000000-0000-0000-0000-000000000000', 'a1111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'alice-rpc@example.com', 'x', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'b2222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'bob-rpc@example.com', 'x', now(), '{}', '{}', now(), now());

-- ---------------------------------------------------------------------------
-- Unauthenticated (authenticated role but no sub claim): all three raise 28000.
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);

select throws_ok($$ select public.create_group('X') $$, '28000', 'not_authenticated', 'create_group: unauthenticated raises 28000');
select throws_ok($$ select public.join_group('t') $$, '28000', 'not_authenticated', 'join_group: unauthenticated raises 28000');
select throws_ok($$ select * from public.get_invite_info('t') $$, '28000', 'not_authenticated', 'get_invite_info: unauthenticated raises 28000');

-- ---------------------------------------------------------------------------
-- alice creates a group.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok($$ select public.create_group('  Alps Crew  ') $$, 'create_group: alice creates a group');
select is((select count(*)::int from public.groups where name = 'Alps Crew'), 1, 'create_group: name is trimmed, group is visible to alice');
select is(
  (select created_by from public.groups where name = 'Alps Crew'),
  'a1111111-1111-1111-1111-111111111111'::uuid,
  'create_group: created_by is the caller'
);
select is(
  (select role from public.group_members m join public.groups g on g.id = m.group_id
    where g.name = 'Alps Crew' and m.user_id = 'a1111111-1111-1111-1111-111111111111'),
  'owner',
  'create_group: caller is owner member'
);
select is((select count(*)::int from public.group_members m join public.groups g on g.id = m.group_id where g.name = 'Alps Crew'), 1, 'create_group: exactly one member row');
select is(
  (select public.create_group('Beach Crew') is not null),
  true,
  'create_group: returns an id'
);
select throws_ok($$ select public.create_group('') $$, '23514', null, 'create_group: empty name rejected');
select throws_ok($$ select public.create_group('   ') $$, '23514', null, 'create_group: whitespace-only name rejected');
select throws_ok($$ select public.create_group(repeat('x', 101)) $$, '23514', null, 'create_group: 101-char name rejected');

-- alice creates an invite for Alps Crew (via the normal grant + RLS).
insert into public.invites (group_id, expires_at)
select id, now() + interval '7 days' from public.groups where name = 'Alps Crew';

-- Fixture invites with known tokens (inserted as postgres).
reset role;
insert into public.invites (group_id, token, expires_at, revoked_at, created_at)
select id, t.token, t.expires_at, t.revoked_at, t.created_at
from public.groups g,
  (values
    ('tok-valid', now() + interval '7 days', null::timestamptz, now()),
    ('tok-expired', now() - interval '1 day', null, now() - interval '5 days'),
    ('tok-revoked', now() + interval '7 days', now(), now())
  ) as t (token, expires_at, revoked_at, created_at)
where g.name = 'Alps Crew';

-- ---------------------------------------------------------------------------
-- bob: not a member yet.
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.groups where name = 'Alps Crew'), 0, 'bob: cannot see the group before joining');

select is((select count(*)::int from public.get_invite_info('tok-valid')), 1, 'get_invite_info: valid token returns one row');
select is((select group_name from public.get_invite_info('tok-valid')), 'Alps Crew', 'get_invite_info: returns the group name');
select ok((select expires_at > now() + interval '6 days' from public.get_invite_info('tok-valid')), 'get_invite_info: returns the expiry');
select is((select count(*)::int from public.get_invite_info('tok-expired')), 0, 'get_invite_info: expired token returns no rows');
select is((select count(*)::int from public.get_invite_info('tok-revoked')), 0, 'get_invite_info: revoked token returns no rows');
select is((select count(*)::int from public.get_invite_info('nope')), 0, 'get_invite_info: unknown token returns no rows');
select is(
  (select array_agg(a.attname::text order by a.attnum)
     from pg_proc p, unnest(p.proargnames) with ordinality as n(attname, attnum)
     cross join lateral (select n.attname, n.attnum) a
    where p.oid = 'public.get_invite_info(text)'::regprocedure and n.attnum > 1),
  array['group_id', 'group_name', 'expires_at'],
  'get_invite_info: returns only group_id, group_name, expires_at'
);

select throws_ok($$ select public.join_group('tok-expired') $$, 'P0001', 'invite_invalid', 'join_group: expired token rejected');
select throws_ok($$ select public.join_group('tok-revoked') $$, 'P0001', 'invite_invalid', 'join_group: revoked token rejected');
select throws_ok($$ select public.join_group('nope') $$, 'P0001', 'invite_invalid', 'join_group: unknown token rejected');
select is((select count(*)::int from public.groups where name = 'Alps Crew'), 0, 'bob: failed joins did not grant visibility');

select lives_ok($$ select public.join_group('tok-valid') $$, 'join_group: valid token works');
select is(
  (select public.join_group('tok-valid') = (select id from public.groups where name = 'Alps Crew')),
  true,
  'join_group: returns the group id (also when joining twice)'
);
select is(
  (select count(*)::int from public.group_members m join public.groups g on g.id = m.group_id
    where g.name = 'Alps Crew' and m.user_id = 'b2222222-2222-2222-2222-222222222222'),
  1,
  'join_group: joining twice leaves one member row'
);
select is(
  (select role from public.group_members m join public.groups g on g.id = m.group_id
    where g.name = 'Alps Crew' and m.user_id = 'b2222222-2222-2222-2222-222222222222'),
  'member',
  'join_group: joiner is a plain member'
);
select is((select count(*)::int from public.groups where name = 'Alps Crew'), 1, 'bob: sees the group after joining');

-- alice joins her own group: stays owner.
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok($$ select public.join_group('tok-valid') $$, 'join_group: owner joining own group does not fail');
select is(
  (select role from public.group_members m join public.groups g on g.id = m.group_id
    where g.name = 'Alps Crew' and m.user_id = 'a1111111-1111-1111-1111-111111111111'),
  'owner',
  'join_group: owner stays owner'
);

-- ---------------------------------------------------------------------------
-- Removing a member revokes the group's active invites; leaving does not.
-- ---------------------------------------------------------------------------
reset role;
update public.invites set revoked_at = now() - interval '2 days' where token = 'tok-revoked';
insert into public.invites (group_id, token)
select id, 'tok-beach' from public.groups where name = 'Beach Crew';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$ delete from public.group_members
      where user_id = 'b2222222-2222-2222-2222-222222222222'
        and group_id = (select id from public.groups where name = 'Alps Crew') $$,
  'owner removes bob from Alps Crew'
);

reset role;
select is(
  (select count(*)::int from public.invites i join public.groups g on g.id = i.group_id
    where g.name = 'Alps Crew' and i.revoked_at is null),
  0,
  'removal: all invites of the group are now revoked'
);
select is(
  (select revoked_at from public.invites where token = 'tok-revoked'),
  now() - interval '2 days',
  'removal: a previously revoked invite keeps its original revoked_at'
);
select is(
  (select revoked_at from public.invites where token = 'tok-beach'),
  null,
  'removal: another group''s invites are untouched'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select public.join_group('tok-valid') $$, 'P0001', 'invite_invalid', 'removed member cannot rejoin with the old link');

-- bob leaves by himself: invites stay active.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select public.create_group('Leave Crew');
reset role;
insert into public.invites (group_id, token)
select id, 'tok-leave' from public.groups where name = 'Leave Crew';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok($$ select public.join_group('tok-leave') $$, 'bob joins Leave Crew');
select lives_ok(
  $$ delete from public.group_members
      where user_id = 'b2222222-2222-2222-2222-222222222222'
        and group_id = (select id from public.groups where name = 'Leave Crew') $$,
  'bob leaves Leave Crew by himself'
);
reset role;
select is((select revoked_at from public.invites where token = 'tok-leave'), null, 'leaving: invites stay active');

-- Deleting the whole group still works (cascade does not hit the trigger logic).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok($$ delete from public.groups where name = 'Leave Crew' $$, 'owner deletes the whole group');
reset role;
select is((select count(*)::int from public.groups where name = 'Leave Crew'), 0, 'group is gone');
select ok(
  not has_function_privilege('authenticated', 'private.revoke_invites_on_member_removal()', 'execute'),
  'trigger function: authenticated has no execute'
);

-- Deleting a group that still has another member (exercises the "group
-- still exists" guard path of the removal trigger).
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select public.create_group('Del Crew');
reset role;
insert into public.invites (group_id, token)
select id, 'tok-del' from public.groups where name = 'Del Crew';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok($$ select public.join_group('tok-del') $$, 'bob joins Del Crew');
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok($$ delete from public.groups where name = 'Del Crew' $$, 'owner deletes a group that still has another member');
reset role;
select is(
  (select count(*)::int from public.group_members m where m.user_id = 'b2222222-2222-2222-2222-222222222222'
    and not exists (select 1 from public.groups g where g.id = m.group_id)),
  0,
  'deleted group: no orphan member rows'
);
select is((select count(*)::int from public.invites where token = 'tok-del'), 0, 'deleted group: invites are gone');

-- ---------------------------------------------------------------------------
-- Privileges and attributes.
-- ---------------------------------------------------------------------------
reset role;

select ok(not has_function_privilege('anon', 'public.create_group(text)', 'execute'), 'create_group: anon cannot execute');
select ok(not has_function_privilege('public', 'public.create_group(text)', 'execute'), 'create_group: PUBLIC cannot execute');
select ok(not has_function_privilege('anon', 'public.join_group(text)', 'execute'), 'join_group: anon cannot execute');
select ok(not has_function_privilege('public', 'public.join_group(text)', 'execute'), 'join_group: PUBLIC cannot execute');
select ok(not has_function_privilege('anon', 'public.get_invite_info(text)', 'execute'), 'get_invite_info: anon cannot execute');
select ok(not has_function_privilege('public', 'public.get_invite_info(text)', 'execute'), 'get_invite_info: PUBLIC cannot execute');
select ok(
  has_function_privilege('authenticated', 'public.create_group(text)', 'execute')
  and has_function_privilege('authenticated', 'public.join_group(text)', 'execute')
  and has_function_privilege('authenticated', 'public.get_invite_info(text)', 'execute'),
  'authenticated can execute all three RPCs'
);
select ok(
  (select bool_and(prosecdef and proconfig @> array['search_path=""']) and count(*) = 3
     from pg_proc
    where oid in ('public.create_group(text)'::regprocedure, 'public.join_group(text)'::regprocedure, 'public.get_invite_info(text)'::regprocedure)),
  'all three RPCs are security definer with empty search_path'
);
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and (p.prosrc ~* 'trip' or p.proname ~* 'trip')),
  0,
  'no function in public/private references trip anymore'
);

select * from finish();
rollback;
