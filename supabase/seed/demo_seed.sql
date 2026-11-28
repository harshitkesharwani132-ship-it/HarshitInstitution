-- DEMO DATA ONLY. No real people. Optional: run manually in the SQL editor on a development project.
-- Creates demo subjects, batches and student records WITHOUT logins. Names are prefixed "DEMO".
insert into public.subjects (name) values ('DEMO Mathematics'), ('DEMO Science') on conflict do nothing;

insert into public.batches (name, class_grade, subject_id, schedule_days, start_time, end_time)
select 'DEMO Class 8 Maths (Morning)', '8', s.id, array['Mon','Wed','Fri'], '07:00', '08:00'
from public.subjects s where lower(s.name) = 'demo mathematics' on conflict do nothing;

insert into public.students (student_code, full_name, class_grade) values
  ('DEMO-001', 'DEMO Student A', '8'), ('DEMO-002', 'DEMO Student B', '8') on conflict do nothing;

insert into public.batch_students (batch_id, student_id)
select b.id, st.id from public.batches b cross join public.students st
where b.name = 'DEMO Class 8 Maths (Morning)' and st.student_code in ('DEMO-001', 'DEMO-002')
  and not exists (select 1 from public.batch_students x where x.batch_id = b.id and x.student_id = st.id and x.status = 'active');
