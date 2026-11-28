# Database architecture (Prompt 3)

Builds on Prompt 2 (`profiles`) and 2.5 (institute IDs, owner role). Nothing there is replaced.

## Apply
Run in order in the Supabase SQL editor (or `supabase db push`). All are re-runnable:
1. `supabase/migrations/20260101000000_profiles.sql`
2. `supabase/migrations/20260102000000_institute_login_ids.sql`
3. `supabase/migrations/20260103000000_institute_schema.sql`
4. `supabase/migrations/20260104000000_batch_management.sql`  (Prompt 5: `staff_teacher_directory` view)

Optional: `supabase/optional/storage_study_materials.sql` (private bucket + policies), `supabase/seed/demo_seed.sql` (clearly marked DEMO data).
Environment variable names are unchanged (see `.env.example`). The service-role key stays server-only; nothing in this phase needs it in the browser.

## Tables and relationships
```
institutes 1 ─ n profiles (existing; + institute_id)        profiles: owner | teacher | parent | student, login_id, status
profiles(student) 1 ─ 0..1 students ─ n batch_students ─ 1 batches ─ 1 subjects
profiles(parent)  n ─ n students           via parent_student_links
profiles(teacher) n ─ n batches            via batch_teachers
batches 1 ─ n class_sessions 1 ─ n attendance_records n ─ 1 students
attendance_records 1 ─ n attendance_absence_reasons (parent explanation; never alters the original status)
study_materials n ─ n batches              via material_batch_access   (+ private storage_path)
```
- UUID primary keys, indexes on lookup columns, `created_at`/`updated_at` (trigger) everywhere.
- CHECK constraints: roles (`owner|parent|student|teacher`), account/record statuses, attendance `Present|Absent|Late`.
- Partial unique indexes stop duplicate *active* parent links, teacher assignments and enrolments; `(session_id, student_id)` is unique for attendance.
- Every foreign key is `ON DELETE RESTRICT` and no one has DELETE privilege: deactivate or archive instead, so attendance history survives.
- Triggers: a parent link must point to a `parent` profile, a batch teacher to a `teacher`, a student login to a `student`; attendance requires enrolment in the session's batch on that date; actor columns (`marked_by`, `uploaded_by`, `created_by`) are stamped from the signed-in user.
- No password columns exist. Supabase Auth stores passwords.
- Single-institute design: `institute_id` defaults to the one `institutes` row, so existing server code needs no change.

## Access (RLS enabled on every table; helpers are SECURITY DEFINER so policies never recurse)
| Data | Owner | Teacher | Parent | Student |
|---|---|---|---|---|
| students, batches, sessions, attendance, enrolments, materials | read/write | read/write | linked children only (read; no materials) | own record, attendance, own batches' published materials (read) |
| parent links, batch teachers, subjects, institutes | read/write | read only | own links | none |
| parent login IDs / student login IDs | yes | yes, via view `staff_login_directory` (ID + name + status only) | own profile | **only** their linked parent's login ID via `get_my_parent_login_ids()` |
| absence reasons | read/ack | read/ack | insert/read own, for linked child's Absent/Late records | none |
| profiles | own + teachers | own | own | own |
Inactive accounts resolve to no role, so they lose all access. Users cannot write `profiles` at all (no grant, no policy, update trigger), so they cannot change their role, login ID, institute or status. Teachers cannot touch owner rows.
Students cannot see parent email/name/password and cannot reset or sign in as the parent: the RPC returns the login ID string only, and passwords exist only in Supabase Auth (reset via the Prompt 2.5 workflow).

## Migrating existing accounts
Migration 3 gives every profile the default institute and creates a `students` row for each existing student profile (code = its login ID). Then, with the service role / SQL editor, link families and batches:
```sql
insert into public.parent_student_links (parent_id, student_id)
select p.id, s.id from public.profiles p, public.students s where p.login_id = 'PARENT-ID' and s.student_code = 'STUDENT-CODE';
```

## Creating test accounts with roles (no UI yet; trusted context only)
1. Dashboard > Authentication > Users > Add user (or `npm run create-owner` for the owner).
2. `insert into public.profiles (id, login_id, full_name, email, role) values ('<auth uuid>', 'STU-001', 'Name', 'email', 'student');`
3. For a student: `insert into public.students (profile_id, student_code, full_name) ...`, then enrol and link a parent as above.
Use only fake data for test accounts.

## Storage
Not configured in the app yet. `supabase/optional/storage_study_materials.sql` creates a **private** `study-materials` bucket; path `materials/<material_id>/<file>`; staff read/write, students read only files of published materials assigned to their active batches; no delete policy.

## Verifying RLS
`supabase/tests/rls_checks.sql` builds fake users inside a transaction, impersonates anon/parent/student/teacher/owner, checks permitted and denied access, then rolls back. Covers: anon denied; parent sees only the linked child and cannot edit attendance/roles; student sees only own data, own batch's material, only the linked parent's login ID, cannot edit the parent ID; teacher sees institute-wide data but cannot change owner or own role; constraints (duplicates, bad status, non-enrolled attendance, deletes).
**Status: written, not yet run.** Run it on a development project after the migrations and treat any failure as a blocker. Signing in "as a parent" is prevented by Supabase Auth (separate credentials); it can't be tested in SQL.
