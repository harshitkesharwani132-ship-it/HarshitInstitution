# Authentication setup (Supabase)

Email + password sign in for Parent, Student and Teacher accounts. Passwords exist only in Supabase Auth.

## 1. Create and connect a Supabase project
1. Create a project at supabase.com.
2. Project Settings > API: copy the **Project URL** and the **anon public** key.
3. `cp .env.example .env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   Never put the service-role key in this app or in any `NEXT_PUBLIC_` variable.
4. `npm install`, then `npm run dev`.

## 2. Apply the migration
Run `supabase/migrations/20260101000000_profiles.sql` in the Supabase SQL editor
(or `supabase db push` if you use the Supabase CLI). It is safe to re-run.

## 3. Auth settings (Dashboard > Authentication)
- **Providers > Email**: enabled. **Turn OFF "Allow new users to sign up"** so there is no public self-registration. The app never calls `signUp`.
- **URL Configuration**: set Site URL to your site (e.g. `http://localhost:3000` for development) and add
  `http://localhost:3000/auth/callback` (and your production equivalent) to Redirect URLs. Password reset links need this.
- Minimum password length: set to 8 or more to match the reset form.

## 4. How authorized accounts receive roles
Roles are never chosen by the user. An administrator (trusted context only):
1. Creates the user in Dashboard > Authentication > Users (email + temporary password).
2. Inserts a matching row in `public.profiles` with `role` (`parent` / `student` / `teacher`) and `account_status`.
   See `supabase/provision-account.example.sql`.

Signed-in users can only **read** their own profile row. They have no insert, update or delete access, so they cannot change
their role or status. To disable someone, set `account_status` to `inactive` or `suspended`.

## 5. How access is enforced
- `src/middleware.ts` refreshes the session cookie and redirects signed-out visitors away from `/…/dashboard`.
- Each dashboard page calls `getPortalAccess()` (`src/lib/auth/access.ts`) on the server: it verifies the user with Supabase Auth,
  then reads role and status from `profiles`. Wrong role, inactive or missing profile means the page content is not shown.
- The login form's role check is only quick feedback. It is not a security boundary.
- Row Level Security on `profiles` is the database-level protection. Later tables must have their own RLS.

## 6. Password reset
`/forgot-password` sends a reset email. The link goes through `/auth/callback` to `/reset-password`.
Open the link in the same browser where you requested it (PKCE flow).

## Manual test checklist (needs a real Supabase project)
- Sign in as each role on its own login page: lands on its dashboard.
- Refresh the dashboard: still signed in.
- Sign out: returned to the homepage; `/…/dashboard` redirects to login.
- Signed in as a parent, open `/teacher/dashboard`: "not for your account" page.
- Set `account_status = 'inactive'`: sign in is refused, dashboard shows "not active".
- With the anon key, `select`, `update profiles set role = 'teacher'` and `insert` for your own row: update/insert must fail.
- Forgot password: email arrives, link opens `/reset-password`, new password works.
