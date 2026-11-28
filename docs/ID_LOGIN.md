# Institute ID login (Prompt 2.5)

Users sign in with an **institute ID + password**. Supabase Auth still owns passwords and sessions.

## How the ID maps to a Supabase Auth account
- `profiles.login_id` holds the institute ID (unique, case-insensitive via `login_id_key`).
- `profiles.email` is the account's Supabase Auth email. It is either a **real email** (needed for email reset) or a
  **private internal address** (`acct-<uuid>@accounts.harshit-institution.example`, domain overridable with
  `AUTH_INTERNAL_EMAIL_DOMAIN`) for people without email.
- `POST /api/auth/login` (server): looks up the email by ID using the service-role key, signs in through the SSR Supabase
  client (cookies = normal Supabase session), then verifies role, `account_status` and `must_change_password` from the
  trusted profile. The browser only sends ID + password and never receives the email or any lookup data.
- Unknown ID and wrong password return the same message (`Incorrect ID or password.`); unknown IDs still run a dummy sign-in
  so timing is similar. A role/status message is shown only after the password was verified.
- No app-level rate limiting is added; rely on Supabase Auth's built-in limits and consider adding your own.

## Passwords and reset
- Nobody can read passwords. The owner can only **issue a one-time temporary password** for a teacher
  (`/teacher/owner` > Reset password). It sets `must_change_password = true`; the next sign in is sent to `/change-password`
  and dashboards refuse access until a new password is set (`POST /api/auth/change-password`).
- Self-service reset: `/forgot-password` takes the ID and, only if the account has a real email, sends a Supabase reset link
  (`/auth/callback` -> `/reset-password`). The response is always the same. Accounts with internal emails use a temporary
  password from the owner. (Parent/student temporary passwords are not part of this phase: the owner manages teachers only;
  parent/student accounts without a real email need an administrator to reset via the Supabase dashboard.)

## Migrating existing (Prompt 2) accounts
Run `supabase/migrations/20260102000000_institute_login_ids.sql`. Existing profiles get a placeholder ID such as `TEA-1A2B3C4D`
so nobody is locked out by the migration. Then, in the SQL editor:
```sql
select login_id, full_name, role, email from public.profiles order by role, full_name;
update public.profiles set login_id = 'T-014' where email = 'teacher@example.com';  -- assign the real institute ID
```
Tell each person their ID. Their existing password and Auth email keep working; email-based sign in is no longer offered.

## Creating the first owner (server-side, once)
1. Put `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL` in `.env.local` (git-ignored; never commit).
2. `OWNER_LOGIN_ID=OWNER-01 OWNER_FULL_NAME="Full Name" OWNER_EMAIL=you@real-domain.com npm run create-owner`
3. The script prints a generated temporary password once. Sign in at **Teacher sign in > Owner Login**
   (`/teacher/owner/login`) and you will be forced to choose a new password.
Credentials are never in the repo or frontend code. The script refuses to run if an owner exists (unless `ALLOW_ADDITIONAL_OWNER=yes`).

## Who can do what
| Action | Owner | Teacher/Parent/Student |
|---|---|---|
| View teacher profiles | yes (RLS policy `profiles_select_teachers_for_owner`) | no |
| Create/edit/deactivate teachers, issue temp passwords | yes, via `/api/owner/*` (re-checks active owner on the server) | 401/403 |
| Change own role / ID / status | no | no (no write grants; update trigger blocks user JWTs) |
Writes to `profiles` happen only with the service-role key on the server. Deactivation sets `account_status = 'inactive'`
**and** bans the Auth user so sessions cannot refresh.

## Required Supabase settings
Same as `docs/AUTH_SETUP.md`, plus: service-role key available to the server only. If Supabase rejects the internal email
domain, set `AUTH_INTERNAL_EMAIL_DOMAIN` to a domain you control or enter real emails.

## Manual test checklist (needs a Supabase project; none of this has been run)
- Migrate; confirm placeholder IDs; sign in with an ID per role; refresh keeps the session; sign out.
- Wrong ID and wrong password show the identical message.
- Teacher ID on the parent portal: refused. Teacher cannot open `/teacher/owner` or call `/api/owner/teachers` (403).
- Owner: create teacher, edit ID/email, deactivate (sign-in refused, existing session stops refreshing), reactivate, reset password
  (teacher forced to `/change-password`).
- With the anon key: `update profiles set role='owner'` fails; teacher `select` of other profiles returns only own row.
