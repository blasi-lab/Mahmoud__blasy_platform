-- ============================================================
-- د محمود بلاسي - صلاحيات التعديل النهائية
-- المدرس: تحكم كامل في كل حاجة + إدارة حسابات السكرتارية.
-- السكرتارية: تعديل البيانات اليومية بس، من غير تغيير أدوار أو حذف حساب المدرس.
-- شغّل الملف ده بعد supabase_editing.sql.
-- ============================================================

-- 1) نشيل سياسات المدرس القديمة المقيّدة بمجموعاته
drop policy if exists "teacher manages own groups" on public.groups;
drop policy if exists "teacher manages sessions" on public.sessions;
drop policy if exists "teacher manages attendance" on public.attendance;
drop policy if exists "teacher manages grades" on public.grades;
drop policy if exists "teacher manages payments" on public.payments;
drop policy if exists "teacher manages materials" on public.materials;
drop policy if exists "teacher enrollment insert" on public.enrollments;
drop policy if exists "teacher enrollment delete" on public.enrollments;
drop policy if exists "teacher updates own students" on public.profiles;
drop policy if exists "teacher reads enrolled profiles" on public.profiles;

-- 2) المدرس: تحكم كامل
drop policy if exists "teacher full groups" on public.groups;
create policy "teacher full groups" on public.groups
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full sessions" on public.sessions;
create policy "teacher full sessions" on public.sessions
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full attendance" on public.attendance;
create policy "teacher full attendance" on public.attendance
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full grades" on public.grades;
create policy "teacher full grades" on public.grades
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full payments" on public.payments;
create policy "teacher full payments" on public.payments
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full materials" on public.materials;
create policy "teacher full materials" on public.materials
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full enrollments" on public.enrollments;
create policy "teacher full enrollments" on public.enrollments
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- المدرس يعدّل أي حساب ما عدا حساب مدرس تاني
drop policy if exists "teacher updates accounts" on public.profiles;
create policy "teacher updates accounts" on public.profiles
  for update to authenticated
  using (public.is_teacher() and role <> 'teacher')
  with check (role in ('student', 'secretary', 'parent'));

-- 3) السكرتارية: تعديل بيانات الطلاب بس، وممنوع تغيير الأدوار
drop policy if exists "secretary updates students" on public.profiles;
create policy "secretary updates students" on public.profiles
  for update to authenticated
  using (public.is_secretary() and role = 'student')
  with check (role = 'student');

-- 4) دوال إدارة الحسابات (المدرس بس)
create or replace function public.set_user_role(p_email text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid; cur text;
begin
  if not public.is_teacher() then raise exception 'تغيير الأدوار للمدرس بس'; end if;
  if p_role not in ('student', 'secretary', 'parent') then raise exception 'الدور غير مسموح'; end if;
  select id, role into pid, cur from public.profiles where lower(email) = lower(trim(p_email));
  if pid is null then raise exception 'مفيش حساب بالبريد ده'; end if;
  if cur = 'teacher' then raise exception 'مش ممكن تغيّر دور حساب المدرس'; end if;
  update public.profiles set role = p_role where id = pid;
end $$;

create or replace function public.remove_user(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid; cur text;
begin
  if not public.is_teacher() then raise exception 'حذف الحسابات للمدرس بس'; end if;
  select id, role into pid, cur from public.profiles where lower(email) = lower(trim(p_email));
  if pid is null then raise exception 'مفيش حساب بالبريد ده'; end if;
  if cur = 'teacher' then raise exception 'مش ممكن تحذف حساب المدرس'; end if;
  delete from public.payments where student_id = pid or recorded_by = pid;
  delete from auth.users where id = pid;
end $$;

grant execute on function public.set_user_role(text, text) to authenticated;
grant execute on function public.remove_user(text) to authenticated;

-- 5) تأكيد
select policyname, cmd from pg_policies where schemaname='public' and tablename in ('groups','profiles','grades') order by tablename, policyname;
