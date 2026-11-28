# Batch management (Prompt 5)

Uses the Prompt 3 tables as they are: `batches`, `subjects`, `batch_teachers`, `batch_students` (+ `students`). No columns or
tables were added. RLS policies were not changed.

## Migration
`supabase/migrations/20260104000000_batch_management.sql` adds ONE read-only view, `staff_teacher_directory`
(id, login ID, full name, status of teachers; visible to active owner/teacher only; no email, no password). It is needed
because `profiles` RLS lets a teacher read only their own row, so colleagues' names could not be shown as assigned teachers.
Same pattern as `staff_login_directory`. Re-runnable. Until it is applied the page still works but shows teacher counts, not names.

## How data is stored
| What | Where |
|---|---|
| Batch name, class/grade, subject, days, start/end time, notes, status | `batches` (`subject_id` -> `subjects`) |
| Teachers on a batch | `batch_teachers` (one row per assignment, `status` active/inactive, `assigned_on`, `ended_on`) |
| Students in a batch | `batch_students` (`status` active/completed/dropped, `enrolled_on`, `ended_on`) |
- Deactivating a batch sets `batches.status = 'inactive'`. Nothing is ever deleted (no one has DELETE privilege).
- Removing a student sets the enrolment to `dropped` with an end date. The student record, login and attendance stay; the student can be enrolled again (a new row).
- Removing a teacher assignment sets it `inactive` with an end date.
- Duplicates are stopped by existing unique indexes: batch name, one active enrolment per student per batch, one active assignment per teacher per batch.

## Routes
| Route | Who |
|---|---|
| `/teacher/batches` | active teacher (in the Teacher nav) |
| `/teacher/owner/batches` | active owner (linked from `/teacher/owner`) |
| `POST /api/batches`, `PATCH /api/batches/[id]` | teacher or owner |
| `GET/POST /api/batches/[id]/students`, `POST /api/batches/[id]/students/[studentId]/remove` | teacher or owner |
| `PUT /api/batches/[id]/teachers` | **owner only** |
All APIs call `requireStaff()` (server-side session + role + status check) and then run as the caller with their own session
client, so RLS applies a second time. The service-role key is not used for batch management. Parents and students get 403.

## Decisions to know about
- **Teacher assignment is owner-only.** Prompt 3's policy `batch_teachers_owner_insert/update` allows only the owner, and loosening RLS was off the table. Teachers see assignments read-only. To let teachers assign, a deliberate policy change would be needed.
- **Subjects are owner-managed** (`subjects` insert is owner-only). Batches pick from existing subjects or none. There is no subject editor yet.
- New enrolments need an active batch and an active student.

## Checks
- `node --experimental-strip-types --test tests/batch-validation.test.mjs` (pure validation, no Supabase needed).
- `supabase/tests/batch_management_checks.sql` (RLS, duplicates, history; **not yet run**, needs a Supabase project).
- Manual: teacher and owner open batch management; parent/student get the blocked page and 403s; create/edit/deactivate; owner assigns teachers and a teacher cannot; enrol, duplicate attempt, remove (student still exists), re-enrol; search and filters; empty and error states.
