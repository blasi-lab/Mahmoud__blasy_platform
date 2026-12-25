-- ============================================================
-- د محمود بلاسي - التعديل من الواجهة + البيانات التجريبية
-- شغّل الملف ده مرة واحدة في SQL Editor بعد supabase_parents.sql.
-- آمن لو شغّلته أكتر من مرة.
-- ============================================================

-- 1) حالة الدفعة: مدفوعة / غير مدفوعة
alter table public.payments add column if not exists status text not null default 'paid';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_status_check') then
    alter table public.payments add constraint payments_status_check check (status in ('paid', 'unpaid'));
  end if;
end $$;
alter table public.payments alter column paid_at drop not null;

-- 2) هل المدرس بيدرّس الطالب ده؟
create or replace function public.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.enrollments e
    join public.groups g on g.id = e.group_id
    where e.student_id = p_student and g.teacher_id = auth.uid()
  );
$$;
grant execute on function public.teaches_student(uuid) to authenticated;

-- 3) صلاحيات السكرتارية على الكتابة
drop policy if exists "secretary manages groups" on public.groups;
create policy "secretary manages groups" on public.groups
  for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary updates sessions" on public.sessions;
create policy "secretary updates sessions" on public.sessions
  for update to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary deletes sessions" on public.sessions;
create policy "secretary deletes sessions" on public.sessions
  for delete to authenticated using (public.is_secretary());

drop policy if exists "secretary manages grades" on public.grades;
create policy "secretary manages grades" on public.grades
  for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary removes enrollments" on public.enrollments;
create policy "secretary removes enrollments" on public.enrollments
  for delete to authenticated using (public.is_secretary());

-- 4) تعديل بيانات الطالب (الاسم والموبايل)
drop policy if exists "secretary updates students" on public.profiles;
create policy "secretary updates students" on public.profiles
  for update to authenticated
  using (public.is_secretary() and role = 'student')
  with check (role = 'student');

drop policy if exists "teacher updates own students" on public.profiles;
create policy "teacher updates own students" on public.profiles
  for update to authenticated
  using (public.is_teacher() and role = 'student' and public.teaches_student(id))
  with check (role = 'student');

-- 5) علامة البيانات التجريبية
alter table public.profiles     add column if not exists is_demo boolean not null default false;
alter table public.groups       add column if not exists is_demo boolean not null default false;
alter table public.enrollments  add column if not exists is_demo boolean not null default false;
alter table public.sessions     add column if not exists is_demo boolean not null default false;
alter table public.attendance   add column if not exists is_demo boolean not null default false;
alter table public.grades       add column if not exists is_demo boolean not null default false;
alter table public.payments     add column if not exists is_demo boolean not null default false;

-- 6) مسح كل البيانات التجريبية في خطوة واحدة
--    العلامة: is_demo = true على الجداول السبعة، وحسابات بريدها @demo.blasilab.test
create or replace function public.wipe_demo_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.payments    where is_demo;
  delete from public.attendance  where is_demo;
  delete from public.grades      where is_demo;
  delete from public.sessions    where is_demo;
  delete from public.enrollments where is_demo;
  delete from public.groups      where is_demo;
  delete from public.profiles    where is_demo;
  delete from auth.users         where email like '%@demo.blasilab.test';
end $$;
revoke all on function public.wipe_demo_data() from public;
grant execute on function public.wipe_demo_data() to service_role;

-- 7) تأكيد
select role, count(*) as accounts, count(*) filter (where is_demo) as demo_accounts
from public.profiles group by role order by role;
