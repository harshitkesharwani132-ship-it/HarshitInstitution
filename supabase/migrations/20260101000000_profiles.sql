-- Harshit Institution: profiles linked to Supabase Auth users.
-- Passwords live only in Supabase Auth (auth.users). Never store them here.

create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete restrict,
  full_name      text not null check (length(btrim(full_name)) > 0),
  email          text not null check (length(btrim(email)) > 0),
  role           text not null,
  account_status text not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint profiles_role_check           check (role in ('parent', 'student', 'teacher')),
  constraint profiles_account_status_check check (account_status in ('active', 'inactive', 'suspended'))
);

create unique index if not exists profiles_email_lower_key on public.profiles (lower(email));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Row Level Security: signed-in users may READ only their own profile.
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

-- No insert/update/delete policies exist for browser users, so they cannot create
-- profiles or change their own role, status or email. Also remove table privileges
-- (Supabase grants broad defaults) as a second layer.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- Profiles are created/changed only by the institute's trusted workflow
-- (Supabase SQL editor / service role on a server), which bypasses RLS.
