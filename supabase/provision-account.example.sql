-- Example only. Run in the Supabase SQL editor (trusted admin context).
-- 1) Create the login first: Dashboard > Authentication > Users > Add user
--    (email + temporary password, "Auto confirm user" on). Copy the new user's UUID.
-- 2) Give that user a role by inserting a profile row. Replace the placeholders.

insert into public.profiles (id, full_name, email, role, account_status)
values (
  '00000000-0000-0000-0000-000000000000',  -- UUID of the Auth user
  'Example Name',
  'example@example.com',                   -- must match the Auth user's email
  'teacher',                               -- parent | student | teacher
  'active'                                 -- active | inactive | suspended
);

-- To disable an account without deleting it:
-- update public.profiles set account_status = 'inactive' where id = '00000000-0000-0000-0000-000000000000';
