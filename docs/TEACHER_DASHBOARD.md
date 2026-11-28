# Teacher dashboard and owner access (Prompt 4)

Builds on Prompts 2, 2.5 and 3. No tables, migrations, RLS policies, login flows or accounts were added or changed.

## Routes
| Route | Who | Notes |
|---|---|---|
| `/teacher/login` | teachers | ID + password; has an **Owner Login** link |
| `/teacher/owner/login` | owner | same ID + password method (`POST /api/auth/login`, role `owner`) |
| `/teacher/dashboard` | active teacher | welcome, summary, attendance activity, my batches, upcoming sessions, recent materials |
| `/teacher/batches`, `/students`, `/attendance`, `/study-materials` | active teacher | **read-only** lists (navigation targets); creating/marking/uploading is a later phase |
| `/teacher/owner` | active owner only | owner name + ID, teacher list, create / edit / deactivate / reset password |

Every page re-checks session, role, `account_status` and `must_change_password` on the server (`resolvePortalAccess`).
A teacher opening `/teacher/owner` sees the "not for your account" page; `/api/owner/*` returns 403 (`requireOwner`).
The middleware only redirects signed-out visitors.

## Dashboard data (all real, all under RLS)
Reads use the signed-in teacher's own session (anon key + JWT). The service-role key is never used for dashboards.
Shown: active batches, active students, sessions in the last 7 days (not cancelled), attendance marked in the last 7 days
(Present / Late / Absent), the teacher's own active batches, next 5 scheduled sessions, 5 most recent non-archived materials.
"Today" and "last 7 days" use `INSTITUTE_TIME_ZONE` (`src/config/site.ts`, `Asia/Kolkata`).
Each section loads independently and shows its own empty or error state.

Omitted on purpose: **total teachers** (teachers cannot read other teachers' profiles under the Prompt 2/3 policies; only the
owner can) and any attendance *percentage* (would need a defined denominator; raw counts are shown instead).

## Owner setup and the initial password
1. Put `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (git-ignored).
2. Run `OWNER_EMAIL=you@real-domain.com npm run create-owner` on your own machine.
   The owner ID defaults to `owner` (override with `OWNER_LOGIN_ID`). The script refuses to run if an owner already exists.
3. **The script generates the initial password and prints it once in your terminal.** Nothing is stored in the repo or the app.
   (Alternatively set `OWNER_INITIAL_PASSWORD` yourself for that one run.)
4. Sign in at `/teacher/owner/login`. You are sent to `/change-password` and cannot reach the owner area until you set a new one.

Teacher accounts created by the owner get a one-time temporary password shown once in the owner area; the teacher must change it
at first sign in. Passwords are never readable by anyone.

## Manual test checklist (needs a Supabase project; none of this has been run)
- Teacher signs in with their ID: lands on `/teacher/dashboard`; numbers match the database; refresh keeps the session; profile menu shows name + ID; Sign out returns home and `/teacher/dashboard` redirects to login.
- Owner signs in with `owner` + printed password: forced to `/change-password`; afterwards lands on `/teacher/owner`.
- Teacher visits `/teacher/owner`: blocked page. Teacher `fetch('/api/owner/teachers', {method:'POST'})`: 403.
- Owner creates, edits, deactivates (sign-in refused), reactivates and resets a teacher; temporary password appears once and is not shown after refresh.
- Parent and student logins and dashboards still work.
- Run `supabase/tests/rls_checks.sql` (still unrun from Prompt 3).
