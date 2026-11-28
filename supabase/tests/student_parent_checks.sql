-- Prompt 6 checks. Run in the Supabase SQL editor on a DEVELOPMENT project after migrations 1-4.
-- Fake users inside a transaction, rolled back. STATUS: written, NOT yet run. Any "FAIL" notice is a blocker.
-- Assumes the DEFAULT policies (parent links owner-only). If you applied supabase/optional/allow_teacher_parent_links.sql,
-- check 3 will print FAIL by design.
begin;
do $$
declare
  t uuid := gen_random_uuid(); o uuid := gen_random_uuid();
  p1 uuid := gen_random_uuid(); p2 uuid := gen_random_uuid();
  sa uuid := gen_random_uuid(); sb uuid := gen_random_uuid(); sc uuid := gen_random_uuid();
  a uuid; b uuid; c uuid; n int; pw text;
begin
  insert into auth.users (id, email, aud, role) select x, x::text || '@test.invalid', 'authenticated', 'authenticated' from unnest(array[t,o,p1,p2,sa,sb,sc]) x;
  insert into public.profiles (id, login_id, full_name, email, role) values
    (t,'TST-T','Teacher',t::text||'@test.invalid','teacher'), (o,'TST-O','Owner',o::text||'@test.invalid','owner'),
    (p1,'TST-P1','Parent One',p1::text||'@test.invalid','parent'), (p2,'TST-P2','Parent Two',p2::text||'@test.invalid','parent'),
    (sa,'TST-SA','Student A',sa::text||'@test.invalid','student'), (sb,'TST-SB','Student B',sb::text||'@test.invalid','student'),
    (sc,'TST-SC','Student C',sc::text||'@test.invalid','student');
  insert into public.students (profile_id, student_code, full_name) values (sa,'TST-SA','Student A') returning id into a;
  insert into public.students (profile_id, student_code, full_name) values (sb,'TST-SB','Student B') returning id into b;
  insert into public.students (profile_id, student_code, full_name) values (sc,'TST-SC','Student C') returning id into c;

  -- 1. Unique IDs: login IDs are case-insensitively unique across all roles; student codes too
  begin insert into public.profiles (id, login_id, full_name, role) values (gen_random_uuid(),'tst-p1','Dup','parent'); raise notice 'FAIL duplicate login ID allowed';
  exception when others then raise notice 'ok duplicate login ID blocked'; end;
  begin insert into public.students (student_code, full_name) values ('tst-sa','Dup'); raise notice 'FAIL duplicate student code allowed';
  exception when unique_violation then raise notice 'ok duplicate student code blocked'; end;

  -- 2. Teacher can register / edit / deactivate a student; cannot repoint the login (students_guard)
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.students (student_code, full_name) values ('TST-NEW','New Student');
  update public.students set class_grade = '9', status = 'inactive' where student_code = 'TST-NEW';
  raise notice 'ok teacher registered, edited and deactivated a student';
  begin update public.students set profile_id = sb where student_code = 'TST-NEW'; raise notice 'FAIL teacher changed a login link';
  exception when others then raise notice 'ok teacher cannot change a student login link'; end;

  -- 3. Teacher cannot link parents under default policy
  begin insert into public.parent_student_links (parent_id, student_id) values (p1, a); raise notice 'FAIL teacher linked a parent';
  exception when insufficient_privilege then raise notice 'ok teacher cannot link parents (owner-only)'; end;
  select count(*) into n from public.staff_login_directory where role in ('parent','student');
  if n >= 5 then raise notice 'ok teacher sees parent/student login IDs via directory'; else raise notice 'FAIL directory rows=%', n; end if;
  select count(*) into n from public.profiles where role in ('parent','student');
  if n = 0 then raise notice 'ok teacher cannot read parent/student profiles directly'; else raise notice 'FAIL teacher reads profiles'; end if;

  -- 4. Owner links: p1 -> A and B (two children), p2 -> A (second parent for A); duplicate active link blocked
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.parent_student_links (parent_id, student_id) values (p1, a), (p1, b), (p2, a);
  begin insert into public.parent_student_links (parent_id, student_id) values (p1, a); raise notice 'FAIL duplicate link allowed';
  exception when unique_violation then raise notice 'ok duplicate active link blocked'; end;
  begin insert into public.parent_student_links (parent_id, student_id) values (sa, b); raise notice 'FAIL non-parent linked';
  exception when others then raise notice 'ok non-parent cannot be linked as parent'; end;

  -- 5. Parent One sees exactly A and B, not C; no write access
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.students;
  if n = 2 then raise notice 'ok parent with two children sees only those two'; else raise notice 'FAIL parent sees % students', n; end if;
  select count(*) into n from public.students where id = c;
  if n = 0 then raise notice 'ok parent cannot see unlinked student'; else raise notice 'FAIL parent sees unlinked student'; end if;
  begin update public.students set full_name = 'Hack' where id = a; get diagnostics n = row_count;
    if n = 0 then raise notice 'ok parent cannot edit student'; else raise notice 'FAIL parent edited student'; end if;
  exception when insufficient_privilege then raise notice 'ok parent cannot edit student'; end;

  -- 6. Student A sees only self, sees parent login IDs P1 and P2 only via the function, never profiles
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', sa, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.students;
  if n = 1 then raise notice 'ok student sees only own record'; else raise notice 'FAIL student sees % students', n; end if;
  select count(*) into n from public.get_my_parent_login_ids();
  if n = 2 then raise notice 'ok student sees both linked parent IDs'; else raise notice 'FAIL parent IDs=%', n; end if;
  select count(*) into n from public.profiles where id in (p1, p2);
  if n = 0 then raise notice 'ok student cannot read parent profile'; else raise notice 'FAIL student reads parent profile'; end if;
  select count(*) into n from public.staff_login_directory;
  if n = 0 then raise notice 'ok student cannot use staff directory'; else raise notice 'FAIL student sees directory'; end if;
  begin update public.students set status = 'inactive' where id = a; get diagnostics n = row_count;
    if n = 0 then raise notice 'ok student cannot edit own record'; else raise notice 'FAIL student edited own record'; end if;
  exception when insufficient_privilege then raise notice 'ok student cannot edit own record'; end;
  begin insert into public.parent_student_links (parent_id, student_id) values (p2, a); raise notice 'FAIL student wrote a link';
  exception when insufficient_privilege or unique_violation then raise notice 'ok student cannot write links'; end;
end $$;
rollback;
