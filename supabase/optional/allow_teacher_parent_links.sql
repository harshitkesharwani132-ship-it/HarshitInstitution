-- OPTIONAL. Not part of the migrations. Read before running.
-- Prompt 3 made parent_student_links writable by the OWNER ONLY, so by default only the owner can link or unlink parents.
-- If the institute decides teachers should do this too, run this file AND set TEACHERS_CAN_LINK_PARENTS=true in the server environment.
-- It adds staff (teacher or owner) insert/update on links only. Nothing else changes; parents and students stay read-only.
drop policy if exists links_staff_insert on public.parent_student_links;
create policy links_staff_insert on public.parent_student_links for insert to authenticated with check (public.is_staff());
drop policy if exists links_staff_update on public.parent_student_links;
create policy links_staff_update on public.parent_student_links for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- To undo: drop policy links_staff_insert / links_staff_update on public.parent_student_links;
