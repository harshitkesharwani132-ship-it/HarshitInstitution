-- RLS verification for Prompt 3. Run in the Supabase SQL editor (or psql as the postgres role) AFTER applying all migrations.
-- It creates TEST users/data inside one transaction, impersonates each role, and ends with ROLLBACK (nothing is kept).
-- Result: a NOTICE "ALL n CHECKS PASSED", or an exception listing every failed check.
-- STATUS: written but NOT yet executed (no database was available when this was authored).

begin;

do $$
declare
  o  uuid := gen_random_uuid();  t  uuid := gen_random_uuid();
  p1 uuid := gen_random_uuid();  p2 uuid := gen_random_uuid();
  u1 uuid := gen_random_uuid();  u2 uuid := gen_random_uuid();
  s1 uuid := gen_random_uuid();  s2 uuid := gen_random_uuid();
  sub uuid := gen_random_uuid(); b1 uuid := gen_random_uuid(); b2 uuid := gen_random_uuid();
  ss1 uuid := gen_random_uuid(); ss2 uuid := gen_random_uuid();
  a1 uuid := gen_random_uuid();  a2 uuid := gen_random_uuid();
  m1 uuid := gen_random_uuid();  m2 uuid := gen_random_uuid();
  n int; rc int; total int := 0; fails text[] := '{}'; txt text;
begin
  -- ---------- fixtures (as the postgres role: bypasses RLS) ----------
  insert into auth.users (id, aud, role, email) values
    (o,'authenticated','authenticated','owner@rls-test.invalid'), (t,'authenticated','authenticated','teacher@rls-test.invalid'),
    (p1,'authenticated','authenticated','parent1@rls-test.invalid'), (p2,'authenticated','authenticated','parent2@rls-test.invalid'),
    (u1,'authenticated','authenticated','student1@rls-test.invalid'), (u2,'authenticated','authenticated','student2@rls-test.invalid');
  insert into public.profiles (id, login_id, full_name, email, role) values
    (o,'TEST-OWNER','Test Owner','owner@rls-test.invalid','owner'), (t,'TEST-TEACHER','Test Teacher','teacher@rls-test.invalid','teacher'),
    (p1,'TEST-PARENT1','Test Parent 1','parent1@rls-test.invalid','parent'), (p2,'TEST-PARENT2','Test Parent 2','parent2@rls-test.invalid','parent'),
    (u1,'TEST-STUDENT1','Test Student 1','student1@rls-test.invalid','student'), (u2,'TEST-STUDENT2','Test Student 2','student2@rls-test.invalid','student');
  insert into public.students (id, profile_id, student_code, full_name, class_grade) values
    (s1,u1,'TEST-S1','Test Student 1','8'), (s2,u2,'TEST-S2','Test Student 2','9');
  insert into public.parent_student_links (parent_id, student_id) values (p1,s1), (p2,s2);
  insert into public.subjects (id, name) values (sub, 'TEST Maths');
  insert into public.batches (id, name, class_grade, subject_id) values (b1,'TEST Batch 1','8',sub), (b2,'TEST Batch 2','9',sub);
  insert into public.batch_students (batch_id, student_id, enrolled_on) values (b1,s1,current_date-30), (b2,s2,current_date-30);
  insert into public.class_sessions (id, batch_id, session_date) values (ss1,b1,current_date), (ss2,b2,current_date);
  insert into public.attendance_records (id, session_id, student_id, status) values (a1,ss1,s1,'Absent'), (a2,ss2,s2,'Present');
  insert into public.study_materials (id, title, storage_path, uploaded_by, status) values
    (m1,'TEST Material 1','materials/'||m1||'/a.pdf',t,'published'), (m2,'TEST Material 2','materials/'||m2||'/b.pdf',t,'published');
  insert into public.material_batch_access (material_id, batch_id) values (m1,b1), (m2,b2);

  -- ---------- unauthenticated ----------
  total := total + 1;
  execute 'set local role anon';
  begin
    select count(*) into n from public.students;
    execute 'reset role'; fails := array_append(fails, 'anon could read students');
  exception when others then execute 'reset role';
  end;
  total := total + 1;
  execute 'set local role anon';
  begin
    select count(*) into n from public.profiles;
    execute 'reset role'; fails := array_append(fails, 'anon could read profiles');
  exception when others then execute 'reset role';
  end;

  -- ---------- parent 1 ----------
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.students;                      total := total + 1; if n <> 1 then fails := array_append(fails, format('parent sees %s students (want 1: only linked child)', n)); end if;
  select count(*) into n from public.students where id = s2;        total := total + 1; if n <> 0 then fails := array_append(fails, 'parent can see an unlinked child'); end if;
  select count(*) into n from public.attendance_records where student_id = s2; total := total + 1; if n <> 0 then fails := array_append(fails, 'parent can see unlinked child attendance'); end if;
  select count(*) into n from public.attendance_records;            total := total + 1; if n <> 1 then fails := array_append(fails, format('parent sees %s attendance rows (want 1)', n)); end if;
  select count(*) into n from public.profiles;                      total := total + 1; if n <> 1 then fails := array_append(fails, format('parent sees %s profiles (want only own)', n)); end if;
  select count(*) into n from public.study_materials;               total := total + 1; if n <> 0 then fails := array_append(fails, 'parent can see study materials'); end if;
  begin  -- parent may explain an absence for their own child
    total := total + 1;
    insert into public.attendance_absence_reasons (attendance_record_id, submitted_by, reason) values (a1, p1, 'Fever');
  exception when others then fails := array_append(fails, 'parent could not submit a reason for own child: ' || sqlerrm);
  end;
  begin  -- ...but not for another family's child
    total := total + 1;
    insert into public.attendance_absence_reasons (attendance_record_id, submitted_by, reason) values (a2, p1, 'Nope');
    fails := array_append(fails, 'parent submitted a reason for an unlinked child');
  exception when others then null;
  end;
  begin  -- parent cannot change an attendance status
    total := total + 1;
    update public.attendance_records set status = 'Present' where id = a1;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'parent changed attendance status'); end if;
  exception when others then null;
  end;
  begin
    total := total + 1;
    update public.profiles set role = 'owner' where id = p1;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'parent changed own role'); end if;
  exception when others then null;
  end;
  execute 'reset role';

  -- ---------- student 1 ----------
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.students;                       total := total + 1; if n <> 1 then fails := array_append(fails, format('student sees %s students (want 1)', n)); end if;
  select count(*) into n from public.attendance_records;             total := total + 1; if n <> 1 then fails := array_append(fails, format('student sees %s attendance rows (want 1)', n)); end if;
  select count(*) into n from public.study_materials;                total := total + 1; if n <> 1 then fails := array_append(fails, format('student sees %s materials (want 1)', n)); end if;
  select count(*) into n from public.study_materials where id = m2;  total := total + 1; if n <> 0 then fails := array_append(fails, 'student can see another batch''s material'); end if;
  select count(*) into n from public.parent_student_links;           total := total + 1; if n <> 0 then fails := array_append(fails, 'student can read parent links'); end if;
  select count(*) into n from public.profiles;                       total := total + 1; if n <> 1 then fails := array_append(fails, format('student sees %s profiles (want only own)', n)); end if;
  select count(*) into n from public.profiles where id = p1;         total := total + 1; if n <> 0 then fails := array_append(fails, 'student can read the parent profile row (email etc.)'); end if;
  select count(*), min(parent_login_id) into n, txt from public.get_my_parent_login_ids();
  total := total + 1; if n <> 1 or txt <> 'TEST-PARENT1' then fails := array_append(fails, format('student got %s parent IDs / value %s (want exactly TEST-PARENT1)', n, txt)); end if;
  select count(*) into n from public.staff_login_directory;          total := total + 1; if n <> 0 then fails := array_append(fails, 'student can read the staff login directory'); end if;
  begin
    total := total + 1;
    update public.students set status = 'inactive' where id = s1;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'student edited a student record'); end if;
  exception when others then null;
  end;
  begin
    total := total + 1;
    update public.profiles set login_id = 'HACKED-1' where id = p1;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'student changed the parent login ID'); end if;
  exception when others then null;
  end;
  begin
    total := total + 1;
    insert into public.attendance_records (session_id, student_id, status) values (ss1, s1, 'Present');
    fails := array_append(fails, 'student inserted attendance');
  exception when others then null;
  end;
  begin  -- there is no password column anywhere a student could read
    total := total + 1;
    execute 'select password from public.profiles limit 1';
    fails := array_append(fails, 'a password column exists on profiles');
  exception when others then null;
  end;
  execute 'reset role';

  -- ---------- teacher ----------
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.students;            total := total + 1; if n <> 2 then fails := array_append(fails, format('teacher sees %s students (want 2)', n)); end if;
  select count(*) into n from public.batches;             total := total + 1; if n <> 2 then fails := array_append(fails, format('teacher sees %s batches (want 2)', n)); end if;
  select count(*) into n from public.attendance_records;  total := total + 1; if n <> 2 then fails := array_append(fails, format('teacher sees %s attendance rows (want 2)', n)); end if;
  select count(*) into n from public.study_materials;     total := total + 1; if n <> 2 then fails := array_append(fails, format('teacher sees %s materials (want 2)', n)); end if;
  select count(*) into n from public.staff_login_directory where role = 'parent'; total := total + 1; if n <> 2 then fails := array_append(fails, format('teacher sees %s parent login IDs (want 2)', n)); end if;
  select count(*) into n from public.profiles where role = 'owner'; total := total + 1; if n <> 0 then fails := array_append(fails, 'teacher can read the owner profile'); end if;
  begin
    total := total + 1;
    update public.profiles set role = 'owner' where id = t;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'teacher changed own role to owner'); end if;
  exception when others then null;
  end;
  begin
    total := total + 1;
    update public.profiles set account_status = 'inactive' where id = o;
    get diagnostics rc = row_count;
    if rc > 0 then fails := array_append(fails, 'teacher changed owner account status'); end if;
  exception when others then null;
  end;
  begin
    total := total + 1;
    insert into public.parent_student_links (parent_id, student_id) values (p1, s2);
    fails := array_append(fails, 'teacher created a parent link (owner-only)');
  exception when others then null;
  end;
  begin  -- teachers may do the normal workflow: mark attendance for an enrolled student
    total := total + 1;
    insert into public.class_sessions (id, batch_id, session_date, start_time) values (gen_random_uuid(), b1, current_date + 1, '10:00');
  exception when others then fails := array_append(fails, 'teacher could not create a class session: ' || sqlerrm);
  end;
  begin
    total := total + 1;
    update public.students set profile_id = null where id = s1;
    fails := array_append(fails, 'teacher re-pointed a student login link');
  exception when others then null;
  end;
  execute 'reset role';

  -- ---------- owner ----------
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.students;  total := total + 1; if n <> 2 then fails := array_append(fails, format('owner sees %s students (want 2)', n)); end if;
  select count(*) into n from public.profiles where role = 'teacher'; total := total + 1; if n <> 1 then fails := array_append(fails, format('owner sees %s teacher profiles (want 1)', n)); end if;
  begin
    total := total + 1;
    insert into public.subjects (name) values ('TEST Science');
  exception when others then fails := array_append(fails, 'owner could not add a subject: ' || sqlerrm);
  end;
  begin
    total := total + 1;
    insert into public.parent_student_links (parent_id, student_id) values (p1, s2);
  exception when others then fails := array_append(fails, 'owner could not create a parent link: ' || sqlerrm);
  end;
  execute 'reset role';

  -- ---------- database constraints (postgres role) ----------
  begin total := total + 1;
    insert into public.attendance_records (session_id, student_id, status) values (ss1, s1, 'Late');
    fails := array_append(fails, 'duplicate attendance record allowed');
  exception when unique_violation then null; end;
  begin total := total + 1;
    insert into public.attendance_records (session_id, student_id, status) values (ss2, s1, 'Present');
    fails := array_append(fails, 'attendance allowed for a student not enrolled in the batch');
  exception when check_violation then null; end;
  begin total := total + 1;
    update public.attendance_records set status = 'Excused' where id = a2;
    fails := array_append(fails, 'invalid attendance status allowed');
  exception when check_violation then null; end;
  begin total := total + 1;
    insert into public.parent_student_links (parent_id, student_id) values (t, s1);
    fails := array_append(fails, 'a teacher profile was linked as a parent');
  exception when check_violation then null; end;
  begin total := total + 1;
    insert into public.batch_students (batch_id, student_id) values (b1, s1);
    fails := array_append(fails, 'duplicate active enrolment allowed');
  exception when unique_violation then null; end;
  begin total := total + 1;
    delete from public.students where id = s1;
    fails := array_append(fails, 'deleting a student with history was allowed');
  exception when foreign_key_violation then null; end;
  select count(*) into n from information_schema.columns
    where table_schema = 'public' and column_name ilike '%password%' and column_name <> 'must_change_password';
  total := total + 1; if n <> 0 then fails := array_append(fails, 'a password-like column exists in public tables'); end if;

  if array_length(fails, 1) > 0 then
    raise exception 'RLS CHECKS FAILED (% of %): %', array_length(fails, 1), total, array_to_string(fails, ' | ');
  end if;
  raise notice 'ALL % CHECKS PASSED', total;
end $$;

rollback;
