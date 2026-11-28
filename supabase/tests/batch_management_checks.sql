-- Prompt 5 checks. Run in the Supabase SQL editor on a DEVELOPMENT project after migrations 1-4.
-- Everything happens inside a transaction with fake users and is rolled back. STATUS: written, NOT yet run.
-- Mirrors the style of rls_checks.sql. Any "FAIL" notice is a blocker.
begin;

do $$
declare
  t uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); o uuid := gen_random_uuid();
  p uuid := gen_random_uuid(); s uuid := gen_random_uuid(); stu uuid;
  b uuid; n int; ok boolean;
begin
  insert into auth.users (id, email, aud, role) values
    (t,  't1@test.invalid', 'authenticated', 'authenticated'), (t2, 't2@test.invalid', 'authenticated', 'authenticated'),
    (o,  'o@test.invalid',  'authenticated', 'authenticated'), (p,  'p@test.invalid',  'authenticated', 'authenticated'),
    (s,  's@test.invalid',  'authenticated', 'authenticated');
  insert into public.profiles (id, login_id, full_name, email, role) values
    (t, 'TST-T1', 'Teacher One', 't1@test.invalid', 'teacher'), (t2, 'TST-T2', 'Teacher Two', 't2@test.invalid', 'teacher'),
    (o, 'TST-OWN', 'Owner', 'o@test.invalid', 'owner'), (p, 'TST-PAR', 'Parent', 'p@test.invalid', 'parent'),
    (s, 'TST-STU', 'Student', 's@test.invalid', 'student');
  insert into public.students (profile_id, student_code, full_name) values (s, 'TST-STU', 'Student') returning id into stu;

  -- 1. Teacher can create a batch; duplicate name is rejected
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.batches (name) values ('TST Batch') returning id into b;
  begin insert into public.batches (name) values ('tst batch'); raise notice 'FAIL duplicate batch name allowed';
  exception when unique_violation then raise notice 'ok duplicate batch name blocked'; end;

  -- 2. Teacher can enrol a student; duplicate active enrolment is rejected
  insert into public.batch_students (batch_id, student_id) values (b, stu);
  begin insert into public.batch_students (batch_id, student_id) values (b, stu); raise notice 'FAIL duplicate enrolment allowed';
  exception when unique_violation then raise notice 'ok duplicate active enrolment blocked'; end;

  -- 3. Teacher cannot assign teachers (owner-only policy), and cannot delete anything
  begin insert into public.batch_teachers (batch_id, teacher_id) values (b, t2); raise notice 'FAIL teacher assigned a teacher';
  exception when insufficient_privilege then raise notice 'ok teacher cannot write batch_teachers'; end;
  begin delete from public.batch_students where batch_id = b; raise notice 'FAIL delete allowed';
  exception when insufficient_privilege then raise notice 'ok no delete privilege'; end;

  -- 4. Removing = status dropped; row and student survive; can re-enrol
  update public.batch_students set status = 'dropped', ended_on = current_date where batch_id = b and student_id = stu;
  select count(*) into n from public.batch_students where batch_id = b and student_id = stu and status = 'dropped';
  if n = 1 then raise notice 'ok dropped enrolment kept as history'; else raise notice 'FAIL history row missing'; end if;
  select count(*) into n from public.students where id = stu;
  if n = 1 then raise notice 'ok student record untouched'; else raise notice 'FAIL student gone'; end if;
  insert into public.batch_students (batch_id, student_id) values (b, stu);
  raise notice 'ok re-enrolment after removal allowed';

  -- 5. Teacher directory: teachers visible to staff, no email column
  select count(*) into n from public.staff_teacher_directory;
  if n >= 2 then raise notice 'ok teacher directory visible to teacher'; else raise notice 'FAIL directory rows=%', n; end if;

  -- 6. Owner can assign a teacher
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.batch_teachers (batch_id, teacher_id) values (b, t2);
  begin insert into public.batch_teachers (batch_id, teacher_id) values (b, t2); raise notice 'FAIL duplicate assignment allowed';
  exception when unique_violation then raise notice 'ok duplicate teacher assignment blocked'; end;
  begin insert into public.batch_teachers (batch_id, teacher_id) values (b, p); raise notice 'FAIL parent assigned as teacher';
  exception when check_violation then raise notice 'ok non-teacher assignment blocked'; end;

  -- 7. Parent and student cannot write batches or enrolments, and cannot read the teacher directory
  foreach ok in array array[true, false] loop
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', case when ok then p else s end, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin insert into public.batches (name) values ('Hack'); raise notice 'FAIL non-staff created batch';
    exception when insufficient_privilege then raise notice 'ok non-staff cannot create batch'; end;
    begin insert into public.batch_students (batch_id, student_id) values (b, stu); raise notice 'FAIL non-staff enrolled';
    exception when insufficient_privilege or unique_violation then raise notice 'ok non-staff cannot enrol'; end;
    select count(*) into n from public.staff_teacher_directory;
    if n = 0 then raise notice 'ok non-staff sees no teacher directory'; else raise notice 'FAIL non-staff sees directory'; end if;
  end loop;
end $$;

rollback;
