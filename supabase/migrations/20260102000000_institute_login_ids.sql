-- Prompt 2.5: institute ID login, owner role, forced password change.
-- Extends public.profiles (no new profile table). Safe to re-run.

alter table public.profiles add column if not exists login_id text;
alter table public.profiles add column if not exists must_change_password boolean not null default false;

-- Existing accounts get a generated placeholder ID (e.g. TEA-1A2B3C4D) so nobody is locked out by the
-- migration itself. Administrators then replace them with real institute IDs (see docs/ID_LOGIN.md).
update public.profiles
set login_id = upper(left(role, 3)) || '-' || upper(substr(replace(id::text, '-', ''), 1, 8))
where login_id is null;

alter table public.profiles alter column login_id set not null;

alter table public.profiles drop constraint if exists profiles_login_id_format;
alter table public.profiles
  add constraint profiles_login_id_format check (login_id ~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$');

-- Case-insensitive uniqueness.
alter table public.profiles add column if not exists login_id_key text generated always as (lower(login_id)) stored;
create unique index if not exists profiles_login_id_key_idx on public.profiles (login_id_key);

-- Add the owner role.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('parent', 'student', 'teacher', 'owner'));

-- Helper for RLS. SECURITY DEFINER so the lookup does not re-enter profiles' own policies (no recursion).
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'owner' and p.account_status = 'active'
  );
$$;

revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- The active owner may READ teacher profiles. Everyone still reads their own row (policy from Prompt 2).
drop policy if exists "profiles_select_teachers_for_owner" on public.profiles;
create policy "profiles_select_teachers_for_owner"
  on public.profiles
  for select
  to authenticated
  using (role = 'teacher' and public.is_owner());

-- There are still NO insert/update/delete policies or grants for browser users. All writes go through
-- server-only code using the service-role key. As a second layer, refuse any UPDATE made with an
-- end-user JWT (auth.uid() is null for the SQL editor and the service role).
create or replace function public.profiles_block_user_updates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    raise exception 'Profiles can only be changed by institute administrators' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_block_user_updates on public.profiles;
create trigger profiles_block_user_updates
  before update on public.profiles
  for each row execute function public.profiles_block_user_updates();
