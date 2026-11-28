# Student and parent management (Prompt 6)

Extends Prompt 2.5/3/5. **No migration was added** and no RLS policy was changed. Tables used as they are:
`students`, `profiles` (role student/parent), `parent_student_links`, `batch_students`, `batches`, and the views/functions
`staff_login_directory` and `get_my_parent_login_ids()` from Prompt 3.

## Pages
| Route | Who |
|---|---|
| `/teacher/students` | active teacher (existing nav item; replaces the read-only list) |
| `/teacher/owner/students` | active owner (linked from `/teacher/owner`) |
| `/student/dashboard` | student: own batches + parent login ID(s) only |
| `/parent/dashboard` | parent: only linked children and their batches |

## Setup workflow (staff)
1. **Add student**: Student ID (type one or "Suggest next ID", e.g. `STU-0001`), name, class, status.
2. Leave "Create a student login" ticked: a Supabase Auth user + profile is created (login ID = student ID). A temporary password is shown **once**; the student must change it at first sign in.
3. **Parent** (owner by default, see below): none, link an existing parent (the page shows exactly who will be linked), or create a new parent account (new ID, name, optional email, one-time temporary password). A same-name parent triggers a duplicate warning that must be confirmed.
4. Tick **batches** (existing, active ones). Enrolment uses the Prompt 5 rules: no duplicate active enrolment.
5. Later, in **Details**: edit name/class/status, create a missing login, reset a student's or parent's password, add/unlink parents, enrol/remove batches.
A parent can be linked to several children; a student can have several parents. Contact email is optional, only for email reset, never a sign-in credential. There is no phone or Google sign-in.

## Security model
- Every API route calls `requireStaff()` (server session, role, `account_status`, password-change check). Parents/students get 403.
- Student record, enrolment and parent-link writes run as the **caller** (RLS applies). The service-role client is used server-side only for what no browser user may do by design: create Auth users + `profiles` rows, activate/deactivate logins, reset passwords, and attach a login to an existing student row.
- Passwords: generated server-side, shown once, never stored readable. Reset = new one-time password + must-change flag; the old one just stops working.
- Reset/status routes act only on student/parent accounts and answer "Account not found." for anything else, so they reveal nothing about other IDs. Taken IDs are reported only as "already in use".
- Deactivating a student also bans their login; reactivating restores it. Nothing is deleted: records, attendance and enrolment history stay (removing = `dropped`, unlinking = `inactive`).
- The student ID is not editable after creation (it is the login ID).
- If saving fails midway, a just-created login is rolled back. If the parent link or a batch enrolment fails after the student is saved, the student stays and a warning says what to redo.

## Decision for you: who may link parents
Prompt 3's RLS lets **only the owner** insert/update `parent_student_links`, and you asked not to weaken RLS, so by default only the owner can link/unlink parents; teachers see "Only the owner can link parent accounts" and can still register students, create student logins, edit, reset passwords and enrol. To let teachers link too, run `supabase/optional/allow_teacher_parent_links.sql` **and** set `TEACHERS_CAN_LINK_PARENTS=true`. The code is policy-agnostic; RLS decides.

## Checks
- `node --experimental-strip-types --test tests/student-validation.test.mjs` (pure validation, ID generation).
- `supabase/tests/student_parent_checks.sql` (RLS: unique IDs, teacher edits, owner-only links, parent sees only own children, student sees only self + parent ID; **not yet run**).
- Manual (needs Supabase): add student with login + new parent + batches; sign in as each with the temporary password and change it; multi-child parent; student on another student's data; reset password; deactivate/reactivate; duplicate ID/parent attempts.
