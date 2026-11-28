-- OPTIONAL: Supabase Storage for study materials. The project has no Storage code yet, so this is NOT in migrations/.
-- Run after 20260103000000_institute_schema.sql, in the SQL editor. The bucket is PRIVATE (public = false); never change that.
-- Object path convention: materials/<study_materials.id>/<file name>   (store this exact path in study_materials.storage_path)
-- Files are downloaded through short-lived signed URLs created server-side after a normal RLS-protected read of the
-- study_materials row, or directly with the user's session (policies below).

insert into storage.buckets (id, name, public) values ('study-materials', 'study-materials', false)
on conflict (id) do update set public = false;

create or replace function public.material_object_id(object_name text)
returns uuid language sql immutable set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) = 'materials'
     and split_part(object_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 2)::uuid
  end
$$;

drop policy if exists study_materials_read_staff on storage.objects;
create policy study_materials_read_staff on storage.objects for select to authenticated
  using (bucket_id = 'study-materials' and public.is_staff());

-- A student can read a file only if its material is published and assigned to one of their active batches.
drop policy if exists study_materials_read_student on storage.objects;
create policy study_materials_read_student on storage.objects for select to authenticated
  using (bucket_id = 'study-materials' and public.material_object_id(name) in (select public.student_material_ids()));

drop policy if exists study_materials_insert_staff on storage.objects;
create policy study_materials_insert_staff on storage.objects for insert to authenticated
  with check (bucket_id = 'study-materials' and public.is_staff());

drop policy if exists study_materials_update_staff on storage.objects;
create policy study_materials_update_staff on storage.objects for update to authenticated
  using (bucket_id = 'study-materials' and public.is_staff()) with check (bucket_id = 'study-materials' and public.is_staff());
-- No delete policy on purpose: archive the material row instead of deleting files.
