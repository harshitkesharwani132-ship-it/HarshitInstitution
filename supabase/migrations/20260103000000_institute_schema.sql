-- Prompt 3: institute database architecture. Extends the Prompt 2 / 2.5 schema (public.profiles is NOT replaced).
-- Safe to re-run. Single-institute design: one row in public.institutes; every institute_id defaults to it.
-- Passwords are never stored here: Supabase Auth owns them.

-- =========================================================================================
-- Institutes + profile link
-- =========================================================================================
create table if not exists public.institutes (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) > 0),
  status     text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.institutes (name)
select 'Harshit Institution' where not exists (select 1 from public.institutes);

create or replace function public.default_institute_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select id from public.institutes order by created_at, id limit 1 $$;

alter table public.profiles add column if not exists institute_id uuid references public.institutes (id) on delete restrict;
update public.profiles set institute_id = public.default_institute_id() where institute_id is null;
alter table public.profiles alter column institute_id set default public.default_institute_id();
alter table public.profiles alter column institute_id set not null;
create index if not exists profiles_institute_idx on public.profiles (institute_id);

-- =========================================================================================
-- Core tables (ON DELETE RESTRICT everywhere: history is kept; deactivate/archive instead of deleting)
-- =========================================================================================
create table if not exists public.students (
  id             uuid primary key default gen_random_uuid(),
  institute_id   uuid not null default public.default_institute_id() references public.institutes (id) on delete restrict,
  profile_id     uuid unique references public.profiles (id) on delete restrict,   -- null until a login exists
  student_code   text not null check (length(btrim(student_code)) > 0),
  full_name      text not null check (length(btrim(full_name)) > 0),
  class_grade    text,
  date_of_birth  date,
  admission_date date,
  status         text not null default 'active' check (status in ('active', 'inactive', 'graduated')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists students_code_uidx on public.students (institute_id, lower(student_code));

create table if not exists public.parent_student_links (
  id           uuid primary key default gen_random_uuid(),
  parent_id    uuid not null references public.profiles (id) on delete restrict,
  student_id   uuid not null references public.students (id) on delete restrict,
  relationship text,
  status       text not null default 'active' check (status in ('active', 'inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists parent_student_links_active_uidx on public.parent_student_links (parent_id, student_id) where status = 'active';
create index if not exists parent_student_links_student_idx on public.parent_student_links (student_id);

create table if not exists public.subjects (
  id           uuid primary key default gen_random_uuid(),
  institute_id uuid not null default public.default_institute_id() references public.institutes (id) on delete restrict,
  name         text not null check (length(btrim(name)) > 0),
  status       text not null default 'active' check (status in ('active', 'inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists subjects_name_uidx on public.subjects (institute_id, lower(name));

create table if not exists public.batches (
  id             uuid primary key default gen_random_uuid(),
  institute_id   uuid not null default public.default_institute_id() references public.institutes (id) on delete restrict,
  name           text not null check (length(btrim(name)) > 0),
  class_grade    text,
  subject_id     uuid references public.subjects (id) on delete restrict,
  schedule_days  text[] not null default '{}' check (schedule_days <@ array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[]),
  start_time     time,
  end_time       time,
  schedule_notes text,
  status         text not null default 'active' check (status in ('active', 'inactive', 'completed', 'archived')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (start_time is null or end_time is null or end_time > start_time)
);
create unique index if not exists batches_name_uidx on public.batches (institute_id, lower(name));
create index if not exists batches_subject_idx on public.batches (subject_id);

create table if not exists public.batch_teachers (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.batches (id) on delete restrict,
  teacher_id  uuid not null references public.profiles (id) on delete restrict,
  status      text not null default 'active' check (status in ('active', 'inactive')),
  assigned_on date not null default current_date,
  ended_on    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (ended_on is null or ended_on >= assigned_on)
);
create unique index if not exists batch_teachers_active_uidx on public.batch_teachers (batch_id, teacher_id) where status = 'active';
create index if not exists batch_teachers_teacher_idx on public.batch_teachers (teacher_id);

create table if not exists public.batch_students (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.batches (id) on delete restrict,
  student_id  uuid not null references public.students (id) on delete restrict,
  status      text not null default 'active' check (status in ('active', 'completed', 'dropped')),
  enrolled_on date not null default current_date,
  ended_on    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (ended_on is null or ended_on >= enrolled_on)
);
create unique index if not exists batch_students_active_uidx on public.batch_students (batch_id, student_id) where status = 'active';
create index if not exists batch_students_student_idx on public.batch_students (student_id);

create table if not exists public.class_sessions (
  id           uuid primary key default gen_random_uuid(),
  batch_id     uuid not null references public.batches (id) on delete restrict,
  session_date date not null,
  start_time   time,
  end_time     time,
  topic        text,
  status       text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_by   uuid references public.profiles (id) on delete restrict,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (start_time is null or end_time is null or end_time > start_time)
);
create unique index if not exists class_sessions_slot_uidx on public.class_sessions (batch_id, session_date, coalesce(start_time, time '00:00'));
create index if not exists class_sessions_batch_date_idx on public.class_sessions (batch_id, session_date);

create table if not exists public.attendance_records (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  status     text not null check (status in ('Present', 'Absent', 'Late')),
  marked_by  uuid references public.profiles (id) on delete restrict,
  marked_at  timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_records_one_per_student_session unique (session_id, student_id)
);
create index if not exists attendance_records_student_idx on public.attendance_records (student_id);

-- Parent explanations live here, separate from the original attendance status (which is never modified by them).
create table if not exists public.attendance_absence_reasons (
  id                   uuid primary key default gen_random_uuid(),
  attendance_record_id uuid not null references public.attendance_records (id) on delete restrict,
  submitted_by         uuid not null references public.profiles (id) on delete restrict,
  reason               text not null check (length(btrim(reason)) > 0 and length(reason) <= 1000),
  status               text not null default 'submitted' check (status in ('submitted', 'acknowledged')),
  acknowledged_by      uuid references public.profiles (id) on delete restrict,
  acknowledged_at      timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (attendance_record_id, submitted_by)
);

create table if not exists public.study_materials (
  id             uuid primary key default gen_random_uuid(),
  institute_id   uuid not null default public.default_institute_id() references public.institutes (id) on delete restrict,
  title          text not null check (length(btrim(title)) > 0),
  description    text,
  subject_id     uuid references public.subjects (id) on delete restrict,
  storage_path   text,           -- PRIVATE object path inside the private 'study-materials' bucket, e.g. materials/<id>/file.pdf
  file_name      text,
  mime_type      text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  uploaded_by    uuid not null references public.profiles (id) on delete restrict,
  status         text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists study_materials_subject_idx on public.study_materials (subject_id);

create table if not exists public.material_batch_access (
  id          uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.study_materials (id) on delete restrict,
  batch_id    uuid not null references public.batches (id) on delete restrict,
  granted_by  uuid references public.profiles (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (material_id, batch_id)
);
create index if not exists material_batch_access_batch_idx on public.material_batch_access (batch_id);

-- =========================================================================================
-- Triggers: updated_at, referenced-profile role checks, actor stamps, attendance enrollment, student guard
-- =========================================================================================
do $$
declare t text;
begin
  foreach t in array array['institutes','students','parent_student_links','subjects','batches','batch_teachers','batch_students',
                           'class_sessions','attendance_records','attendance_absence_reasons','study_materials','material_batch_access']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

-- Referenced profile must have the expected role (SECURITY DEFINER so RLS on profiles can't hide the row).
create or replace function public.check_profile_role()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v uuid; r text;
begin
  v := (to_jsonb(new) ->> tg_argv[1])::uuid;
  if v is null then return new; end if;
  select role into r from public.profiles where id = v;
  if r is distinct from tg_argv[0] then
    raise exception '% must reference a % profile', tg_argv[1], tg_argv[0] using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists parent_student_links_role_check on public.parent_student_links;
create trigger parent_student_links_role_check before insert or update of parent_id on public.parent_student_links
  for each row execute function public.check_profile_role('parent', 'parent_id');
drop trigger if exists batch_teachers_role_check on public.batch_teachers;
create trigger batch_teachers_role_check before insert or update of teacher_id on public.batch_teachers
  for each row execute function public.check_profile_role('teacher', 'teacher_id');
drop trigger if exists students_role_check on public.students;
create trigger students_role_check before insert or update of profile_id on public.students
  for each row execute function public.check_profile_role('student', 'profile_id');

-- Record who did it (only when a signed-in user makes the change; service role / SQL editor keep explicit values).
create or replace function public.stamp_actor()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if tg_table_name = 'attendance_records' then new.marked_by := auth.uid(); new.marked_at := now();
    elsif tg_table_name = 'study_materials' and tg_op = 'INSERT' then new.uploaded_by := auth.uid();
    elsif tg_table_name = 'class_sessions' and tg_op = 'INSERT' then new.created_by := auth.uid();
    elsif tg_table_name = 'material_batch_access' and tg_op = 'INSERT' then new.granted_by := auth.uid();
    end if;
  end if;
  return new;
end $$;

drop trigger if exists attendance_records_stamp on public.attendance_records;
create trigger attendance_records_stamp before insert or update on public.attendance_records for each row execute function public.stamp_actor();
drop trigger if exists study_materials_stamp on public.study_materials;
create trigger study_materials_stamp before insert on public.study_materials for each row execute function public.stamp_actor();
drop trigger if exists class_sessions_stamp on public.class_sessions;
create trigger class_sessions_stamp before insert on public.class_sessions for each row execute function public.stamp_actor();
drop trigger if exists material_batch_access_stamp on public.material_batch_access;
create trigger material_batch_access_stamp before insert on public.material_batch_access for each row execute function public.stamp_actor();

-- A student can only be marked for a session whose batch they were enrolled in on that date.
create or replace function public.check_attendance_enrollment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.class_sessions cs
    join public.batch_students bs on bs.batch_id = cs.batch_id
    where cs.id = new.session_id and bs.student_id = new.student_id
      and bs.enrolled_on <= cs.session_date and (bs.ended_on is null or bs.ended_on >= cs.session_date)
  ) then
    raise exception 'Student was not enrolled in this batch on the session date' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists attendance_records_enrollment_check on public.attendance_records;
create trigger attendance_records_enrollment_check before insert on public.attendance_records
  for each row execute function public.check_attendance_enrollment();

-- Teachers may edit student details but cannot re-point a student to another login or institute.
create or replace function public.students_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_owner() then
    if new.profile_id is distinct from old.profile_id or new.institute_id is distinct from old.institute_id then
      raise exception 'Only the owner can change a student''s login link or institute' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists students_guard on public.students;
create trigger students_guard before update on public.students for each row execute function public.students_guard();

-- =========================================================================================
-- RLS helper functions (SECURITY DEFINER + fixed search_path: they read tables without re-entering policies,
-- so there is no recursion). Inactive accounts resolve to NULL / empty, i.e. no access at all.
-- =========================================================================================
create or replace function public.app_role()
returns text language sql stable security definer set search_path = ''
as $$ select p.role from public.profiles p where p.id = (select auth.uid()) and p.account_status = 'active' $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.app_role() in ('owner', 'teacher'), false) $$;

create or replace function public.my_student_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select s.id from public.students s
  where s.profile_id = (select auth.uid()) and s.status = 'active' and public.app_role() = 'student'
$$;

create or replace function public.linked_student_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select l.student_id from public.parent_student_links l
  where l.parent_id = (select auth.uid()) and l.status = 'active' and public.app_role() = 'parent'
$$;

create or replace function public.my_batch_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select bs.batch_id from public.batch_students bs
  where bs.student_id = public.my_student_id() and bs.status = 'active'
$$;

create or replace function public.child_batch_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select bs.batch_id from public.batch_students bs where bs.student_id in (select public.linked_student_ids()) $$;

create or replace function public.student_material_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select mba.material_id from public.material_batch_access mba
  join public.study_materials sm on sm.id = mba.material_id
  where sm.status = 'published' and mba.batch_id in (select public.my_batch_ids())
$$;

create or replace function public.parent_can_respond(record_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.attendance_records a
    where a.id = record_id and a.status in ('Absent', 'Late') and a.student_id in (select public.linked_student_ids())
  )
$$;

-- A student reads ONLY the login ID(s) of their linked parent(s): no email, no name, nothing else.
create or replace function public.get_my_parent_login_ids()
returns table (parent_login_id text) language sql stable security definer set search_path = ''
as $$
  select p.login_id
  from public.students s
  join public.parent_student_links l on l.student_id = s.id and l.status = 'active'
  join public.profiles p on p.id = l.parent_id and p.account_status = 'active'
  where s.profile_id = (select auth.uid()) and public.app_role() = 'student'
  order by p.login_id
$$;

do $$
declare f text;
begin
  foreach f in array array['default_institute_id()','app_role()','is_staff()','my_student_id()','linked_student_ids()','my_batch_ids()',
                           'child_batch_ids()','student_material_ids()','parent_can_respond(uuid)','get_my_parent_login_ids()','is_owner()']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;

-- Teachers see parent and student LOGIN IDs (never passwords, never emails) through this narrow view.
create or replace view public.staff_login_directory as
  select p.id, p.login_id, p.full_name, p.role, p.account_status
  from public.profiles p
  where p.role in ('parent', 'student') and public.is_staff();

-- =========================================================================================
-- Row Level Security
-- =========================================================================================
alter table public.institutes                  enable row level security;
alter table public.students                    enable row level security;
alter table public.parent_student_links        enable row level security;
alter table public.subjects                    enable row level security;
alter table public.batches                     enable row level security;
alter table public.batch_teachers              enable row level security;
alter table public.batch_students              enable row level security;
alter table public.class_sessions              enable row level security;
alter table public.attendance_records          enable row level security;
alter table public.attendance_absence_reasons  enable row level security;
alter table public.study_materials             enable row level security;
alter table public.material_batch_access       enable row level security;

-- institutes: any active member reads; owner writes
drop policy if exists institutes_select on public.institutes;
create policy institutes_select on public.institutes for select to authenticated using (public.app_role() is not null);
drop policy if exists institutes_owner_write on public.institutes;
create policy institutes_owner_write on public.institutes for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- students
drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated
  using (public.is_staff() or id = public.my_student_id() or id in (select public.linked_student_ids()));
drop policy if exists students_staff_insert on public.students;
create policy students_staff_insert on public.students for insert to authenticated with check (public.is_staff());
drop policy if exists students_staff_update on public.students;
create policy students_staff_update on public.students for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- parent_student_links: staff and the parent read; owner writes. Students get the parent login ID only via get_my_parent_login_ids().
drop policy if exists links_select on public.parent_student_links;
create policy links_select on public.parent_student_links for select to authenticated
  using (public.is_staff() or (parent_id = (select auth.uid()) and public.app_role() = 'parent'));
drop policy if exists links_owner_insert on public.parent_student_links;
create policy links_owner_insert on public.parent_student_links for insert to authenticated with check (public.is_owner());
drop policy if exists links_owner_update on public.parent_student_links;
create policy links_owner_update on public.parent_student_links for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- subjects: any active member reads; owner writes
drop policy if exists subjects_select on public.subjects;
create policy subjects_select on public.subjects for select to authenticated using (public.app_role() is not null);
drop policy if exists subjects_owner_insert on public.subjects;
create policy subjects_owner_insert on public.subjects for insert to authenticated with check (public.is_owner());
drop policy if exists subjects_owner_update on public.subjects;
create policy subjects_owner_update on public.subjects for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- batches
drop policy if exists batches_select on public.batches;
create policy batches_select on public.batches for select to authenticated
  using (public.is_staff() or id in (select public.my_batch_ids()) or id in (select public.child_batch_ids()));
drop policy if exists batches_staff_insert on public.batches;
create policy batches_staff_insert on public.batches for insert to authenticated with check (public.is_staff());
drop policy if exists batches_staff_update on public.batches;
create policy batches_staff_update on public.batches for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- batch_teachers: staff read; owner writes
drop policy if exists batch_teachers_select on public.batch_teachers;
create policy batch_teachers_select on public.batch_teachers for select to authenticated using (public.is_staff());
drop policy if exists batch_teachers_owner_insert on public.batch_teachers;
create policy batch_teachers_owner_insert on public.batch_teachers for insert to authenticated with check (public.is_owner());
drop policy if exists batch_teachers_owner_update on public.batch_teachers;
create policy batch_teachers_owner_update on public.batch_teachers for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- batch_students
drop policy if exists batch_students_select on public.batch_students;
create policy batch_students_select on public.batch_students for select to authenticated
  using (public.is_staff() or student_id = public.my_student_id() or student_id in (select public.linked_student_ids()));
drop policy if exists batch_students_staff_insert on public.batch_students;
create policy batch_students_staff_insert on public.batch_students for insert to authenticated with check (public.is_staff());
drop policy if exists batch_students_staff_update on public.batch_students;
create policy batch_students_staff_update on public.batch_students for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- class_sessions
drop policy if exists class_sessions_select on public.class_sessions;
create policy class_sessions_select on public.class_sessions for select to authenticated
  using (public.is_staff() or batch_id in (select public.my_batch_ids()) or batch_id in (select public.child_batch_ids()));
drop policy if exists class_sessions_staff_insert on public.class_sessions;
create policy class_sessions_staff_insert on public.class_sessions for insert to authenticated with check (public.is_staff());
drop policy if exists class_sessions_staff_update on public.class_sessions;
create policy class_sessions_staff_update on public.class_sessions for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- attendance_records
drop policy if exists attendance_select on public.attendance_records;
create policy attendance_select on public.attendance_records for select to authenticated
  using (public.is_staff() or student_id = public.my_student_id() or student_id in (select public.linked_student_ids()));
drop policy if exists attendance_staff_insert on public.attendance_records;
create policy attendance_staff_insert on public.attendance_records for insert to authenticated with check (public.is_staff());
drop policy if exists attendance_staff_update on public.attendance_records;
create policy attendance_staff_update on public.attendance_records for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- attendance_absence_reasons: parents write/read their own for linked children; staff read and acknowledge. Students: no access.
drop policy if exists reasons_select on public.attendance_absence_reasons;
create policy reasons_select on public.attendance_absence_reasons for select to authenticated
  using (public.is_staff() or (submitted_by = (select auth.uid()) and public.app_role() = 'parent'));
drop policy if exists reasons_parent_insert on public.attendance_absence_reasons;
create policy reasons_parent_insert on public.attendance_absence_reasons for insert to authenticated
  with check (submitted_by = (select auth.uid()) and public.app_role() = 'parent' and status = 'submitted' and public.parent_can_respond(attendance_record_id));
drop policy if exists reasons_staff_update on public.attendance_absence_reasons;
create policy reasons_staff_update on public.attendance_absence_reasons for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- study_materials: staff read all; a student reads only PUBLISHED materials assigned to their active batches
drop policy if exists materials_select on public.study_materials;
create policy materials_select on public.study_materials for select to authenticated
  using (public.is_staff() or id in (select public.student_material_ids()));
drop policy if exists materials_staff_insert on public.study_materials;
create policy materials_staff_insert on public.study_materials for insert to authenticated with check (public.is_staff());
drop policy if exists materials_staff_update on public.study_materials;
create policy materials_staff_update on public.study_materials for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- material_batch_access: staff manage; students see only rows for their own batches
drop policy if exists mba_select on public.material_batch_access;
create policy mba_select on public.material_batch_access for select to authenticated
  using (public.is_staff() or batch_id in (select public.my_batch_ids()));
drop policy if exists mba_staff_insert on public.material_batch_access;
create policy mba_staff_insert on public.material_batch_access for insert to authenticated with check (public.is_staff());
drop policy if exists mba_staff_update on public.material_batch_access;
create policy mba_staff_update on public.material_batch_access for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- =========================================================================================
-- Privileges: nobody anonymous; signed-in users get only what policies can narrow. NO DELETE for anyone
-- (deactivate / archive instead). The service role (server only) bypasses RLS.
-- =========================================================================================
do $$
declare t text;
begin
  foreach t in array array['institutes','students','parent_student_links','subjects','batches','batch_teachers','batch_students',
                           'class_sessions','attendance_records','attendance_absence_reasons','study_materials','material_batch_access']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

grant insert, update on public.students, public.batches, public.batch_students, public.class_sessions,
  public.attendance_records, public.study_materials, public.material_batch_access to authenticated;
grant insert, update on public.parent_student_links, public.subjects, public.batch_teachers to authenticated;
grant update on public.institutes to authenticated;
grant insert, update on public.attendance_absence_reasons to authenticated;

revoke all on public.staff_login_directory from public, anon, authenticated;
grant select on public.staff_login_directory to authenticated;

-- =========================================================================================
-- Migration of existing accounts: each existing student profile gets a students row (code = its login ID).
-- Parent links, batches and enrolments are created afterwards by the institute (see docs/DATABASE.md).
-- =========================================================================================
insert into public.students (profile_id, student_code, full_name, institute_id)
select p.id, p.login_id, p.full_name, p.institute_id
from public.profiles p
where p.role = 'student'
  and not exists (select 1 from public.students s where s.profile_id = p.id)
on conflict do nothing;
