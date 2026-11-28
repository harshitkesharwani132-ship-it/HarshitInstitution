-- Prompt 5: batch management. Safe to re-run.
-- The batches, subjects, batch_teachers and batch_students tables and their RLS policies from Prompt 3 are used as they are.
-- The ONLY addition is a narrow read-only directory so staff can see which teachers are assigned to a batch.
-- Why: profiles RLS lets a teacher read only their own row, so without this a teacher would see "unknown" for colleagues.
-- It exposes id, login ID, name and status of TEACHERS to active staff only: no email, no password, nothing else.
-- It follows the same pattern as public.staff_login_directory (Prompt 3). profiles policies are NOT changed.
create or replace view public.staff_teacher_directory as
  select p.id, p.login_id, p.full_name, p.account_status
  from public.profiles p
  where p.role = 'teacher' and public.is_staff();

revoke all on public.staff_teacher_directory from public, anon, authenticated;
grant select on public.staff_teacher_directory to authenticated;
