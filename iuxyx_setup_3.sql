-- الجزء ٣ من ٤ — سياسات الصلاحيات
-- منصة د محمود بلاسي — مشروع iuxyxgvuhxurdgpididu
-- شغّل الأجزاء بالترتيب ١ ثم ٢ ثم ٣ ثم ٤. كل جزء آمن لو شغّلته أكتر من مرة.

-- تأكيد إن الجزء التاني اشتغل
do $$
begin
  if to_regprocedure('public.is_teacher()') is null then
    raise exception 'شغّل الجزء ٢ من ٤ الأول: الدوال مش موجودة.';
  end if;
end $$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

drop policy if exists "profile self read" on public.profiles;

drop policy if exists "profile self read" on public.profiles;

create policy "profile self read" on public.profiles for select to authenticated using(id=auth.uid());

drop policy if exists "teacher reads enrolled profiles" on public.profiles;

drop policy if exists "teacher reads enrolled profiles" on public.profiles;

create policy "teacher reads enrolled profiles" on public.profiles for select to authenticated using(public.is_teacher() and exists(select 1 from public.enrollments e join public.groups g on g.id=e.group_id where e.student_id=profiles.id and g.teacher_id=auth.uid()));

drop policy if exists "profile self update" on public.profiles;

drop policy if exists "profile self update" on public.profiles;

create policy "profile self update" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role='student');

drop policy if exists "groups public read" on public.groups;

drop policy if exists "groups public read" on public.groups;

create policy "groups public read" on public.groups for select using(true);

drop policy if exists "teacher manages own groups" on public.groups;

drop policy if exists "teacher manages own groups" on public.groups;

create policy "teacher manages own groups" on public.groups for all to authenticated using(teacher_id=auth.uid() and public.is_teacher()) with check(teacher_id=auth.uid() and public.is_teacher());

drop policy if exists "enrollment student or teacher read" on public.enrollments;

drop policy if exists "enrollment student or teacher read" on public.enrollments;

create policy "enrollment student or teacher read" on public.enrollments for select to authenticated using(student_id=auth.uid() or public.teaches_group(group_id));

drop policy if exists "teacher enrollment insert" on public.enrollments;

drop policy if exists "teacher enrollment insert" on public.enrollments;

create policy "teacher enrollment insert" on public.enrollments for insert to authenticated with check(public.teaches_group(group_id));

drop policy if exists "teacher enrollment delete" on public.enrollments;

drop policy if exists "teacher enrollment delete" on public.enrollments;

create policy "teacher enrollment delete" on public.enrollments for delete to authenticated using(public.teaches_group(group_id));

drop policy if exists "sessions enrolled read" on public.sessions;

drop policy if exists "sessions enrolled read" on public.sessions;

create policy "sessions enrolled read" on public.sessions for select to authenticated using(public.is_enrolled(group_id) or public.teaches_group(group_id));

drop policy if exists "teacher manages sessions" on public.sessions;

drop policy if exists "teacher manages sessions" on public.sessions;

create policy "teacher manages sessions" on public.sessions for all to authenticated using(public.teaches_group(group_id)) with check(public.teaches_group(group_id));

drop policy if exists "attendance student or teacher read" on public.attendance;

drop policy if exists "attendance student or teacher read" on public.attendance;

create policy "attendance student or teacher read" on public.attendance for select to authenticated using(student_id=auth.uid() or exists(select 1 from public.sessions s where s.id=session_id and public.teaches_group(s.group_id)));

drop policy if exists "teacher manages attendance" on public.attendance;

drop policy if exists "teacher manages attendance" on public.attendance;

create policy "teacher manages attendance" on public.attendance for all to authenticated using(exists(select 1 from public.sessions s where s.id=session_id and public.teaches_group(s.group_id))) with check(exists(select 1 from public.sessions s where s.id=session_id and public.teaches_group(s.group_id)));

drop policy if exists "materials visible or teacher read" on public.materials;

drop policy if exists "materials visible or teacher read" on public.materials;

create policy "materials visible or teacher read" on public.materials for select to authenticated using((visible_to_students and public.is_enrolled(group_id)) or public.teaches_group(group_id));

drop policy if exists "teacher manages materials" on public.materials;

drop policy if exists "teacher manages materials" on public.materials;

create policy "teacher manages materials" on public.materials for all to authenticated using(public.teaches_group(group_id)) with check(public.teaches_group(group_id));

drop policy if exists "payment student or teacher read" on public.payments;

drop policy if exists "payment student or teacher read" on public.payments;

create policy "payment student or teacher read" on public.payments for select to authenticated using(student_id=auth.uid() or public.teaches_group(group_id));

drop policy if exists "teacher manages payments" on public.payments;

drop policy if exists "teacher manages payments" on public.payments;

create policy "teacher manages payments" on public.payments for all to authenticated using(public.teaches_group(group_id)) with check(public.teaches_group(group_id));

drop policy if exists "grades student or teacher read" on public.grades;

drop policy if exists "grades student or teacher read" on public.grades;

create policy "grades student or teacher read" on public.grades for select to authenticated using(student_id=auth.uid() or public.teaches_group(group_id));

drop policy if exists "teacher manages grades" on public.grades;

drop policy if exists "teacher manages grades" on public.grades;

create policy "teacher manages grades" on public.grades for all to authenticated using(public.teaches_group(group_id)) with check(public.teaches_group(group_id));

drop policy if exists "points student or teacher read" on public.student_points;

drop policy if exists "points student or teacher read" on public.student_points;

create policy "points student or teacher read" on public.student_points for select to authenticated using(student_id=auth.uid() or public.is_teacher());

drop policy if exists "teacher awards points" on public.student_points;

drop policy if exists "teacher awards points" on public.student_points;

create policy "teacher awards points" on public.student_points for insert to authenticated with check(public.is_teacher() and awarded_by=auth.uid());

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

drop policy if exists "teacher full groups" on public.groups;

drop policy if exists "teacher full groups" on public.groups;

create policy "teacher full groups" on public.groups
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full sessions" on public.sessions;

drop policy if exists "teacher full sessions" on public.sessions;

create policy "teacher full sessions" on public.sessions
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full attendance" on public.attendance;

drop policy if exists "teacher full attendance" on public.attendance;

create policy "teacher full attendance" on public.attendance
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full grades" on public.grades;

drop policy if exists "teacher full grades" on public.grades;

create policy "teacher full grades" on public.grades
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full payments" on public.payments;

drop policy if exists "teacher full payments" on public.payments;

create policy "teacher full payments" on public.payments
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full materials" on public.materials;

drop policy if exists "teacher full materials" on public.materials;

create policy "teacher full materials" on public.materials
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher full enrollments" on public.enrollments;

drop policy if exists "teacher full enrollments" on public.enrollments;

create policy "teacher full enrollments" on public.enrollments
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher updates accounts" on public.profiles;

drop policy if exists "teacher updates accounts" on public.profiles;

create policy "teacher updates accounts" on public.profiles
  for update to authenticated
  using (public.is_teacher() and role <> 'teacher')
  with check (role in ('student', 'secretary', 'parent'));

drop policy if exists "secretary updates students" on public.profiles;

drop policy if exists "secretary updates students" on public.profiles;

create policy "secretary updates students" on public.profiles
  for update to authenticated
  using (public.is_secretary() and role = 'student')
  with check (role = 'student');

drop policy if exists "secretary manages groups" on public.groups;

drop policy if exists "secretary manages groups" on public.groups;

create policy "secretary manages groups" on public.groups
  for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary updates sessions" on public.sessions;

drop policy if exists "secretary updates sessions" on public.sessions;

create policy "secretary updates sessions" on public.sessions
  for update to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary deletes sessions" on public.sessions;

drop policy if exists "secretary deletes sessions" on public.sessions;

create policy "secretary deletes sessions" on public.sessions
  for delete to authenticated using (public.is_secretary());

drop policy if exists "secretary manages grades" on public.grades;

drop policy if exists "secretary manages grades" on public.grades;

create policy "secretary manages grades" on public.grades
  for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

drop policy if exists "secretary removes enrollments" on public.enrollments;

drop policy if exists "secretary removes enrollments" on public.enrollments;

create policy "secretary removes enrollments" on public.enrollments
  for delete to authenticated using (public.is_secretary());

drop policy if exists "secretary updates students" on public.profiles;

drop policy if exists "secretary updates students" on public.profiles;

create policy "secretary updates students" on public.profiles
  for update to authenticated
  using (public.is_secretary() and role = 'student')
  with check (role = 'student');

drop policy if exists "teacher updates own students" on public.profiles;

drop policy if exists "teacher updates own students" on public.profiles;

create policy "teacher updates own students" on public.profiles
  for update to authenticated
  using (public.is_teacher() and role = 'student' and public.teaches_student(id))
  with check (role = 'student');

drop policy if exists "parent reads own links" on public.parent_students;

drop policy if exists "parent reads own links" on public.parent_students;

create policy "parent reads own links" on public.parent_students
  for select to authenticated using (parent_id = auth.uid());

drop policy if exists "staff manages parent links" on public.parent_students;

drop policy if exists "staff manages parent links" on public.parent_students;

create policy "staff manages parent links" on public.parent_students
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "parent reads child profile" on public.profiles;

drop policy if exists "parent reads child profile" on public.profiles;

create policy "parent reads child profile" on public.profiles
  for select to authenticated using (public.parent_of(id));

drop policy if exists "parent reads child enrollment" on public.enrollments;

drop policy if exists "parent reads child enrollment" on public.enrollments;

create policy "parent reads child enrollment" on public.enrollments
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child groups" on public.groups;

drop policy if exists "parent reads child groups" on public.groups;

create policy "parent reads child groups" on public.groups
  for select to authenticated using (public.parent_in_group(id));

drop policy if exists "parent reads child sessions" on public.sessions;

drop policy if exists "parent reads child sessions" on public.sessions;

create policy "parent reads child sessions" on public.sessions
  for select to authenticated using (public.parent_in_group(group_id));

drop policy if exists "parent reads child attendance" on public.attendance;

drop policy if exists "parent reads child attendance" on public.attendance;

create policy "parent reads child attendance" on public.attendance
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child grades" on public.grades;

drop policy if exists "parent reads child grades" on public.grades;

create policy "parent reads child grades" on public.grades
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child payments" on public.payments;

drop policy if exists "parent reads child payments" on public.payments;

create policy "parent reads child payments" on public.payments
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "staff manages own shift" on public.staff_shifts;

drop policy if exists "staff manages own shift" on public.staff_shifts;

create policy "staff manages own shift" on public.staff_shifts
  for all to authenticated
  using (profile_id = auth.uid() and public.is_staff())
  with check (profile_id = auth.uid() and public.is_staff());

drop policy if exists "teacher reads all shifts" on public.staff_shifts;

drop policy if exists "teacher reads all shifts" on public.staff_shifts;

create policy "teacher reads all shifts" on public.staff_shifts
  for select to authenticated using (public.is_teacher());

drop policy if exists "teacher manages all shifts" on public.staff_shifts;

drop policy if exists "teacher manages all shifts" on public.staff_shifts;

create policy "teacher manages all shifts" on public.staff_shifts
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "secretary reads own target" on public.staff_targets;

drop policy if exists "secretary reads own target" on public.staff_targets;

create policy "secretary reads own target" on public.staff_targets
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "teacher manages targets" on public.staff_targets;

drop policy if exists "teacher manages targets" on public.staff_targets;

create policy "teacher manages targets" on public.staff_targets
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "staff reads settings" on public.settings;

drop policy if exists "staff reads settings" on public.settings;

create policy "staff reads settings" on public.settings for select to authenticated using (public.is_staff());

drop policy if exists "teacher manages settings" on public.settings;

drop policy if exists "teacher manages settings" on public.settings;

create policy "teacher manages settings" on public.settings for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists "teacher reads audit" on public.audit_log;

drop policy if exists "teacher reads audit" on public.audit_log;

create policy "teacher reads audit" on public.audit_log for select to authenticated using (public.is_teacher());

drop policy if exists "site content public read" on public.site_content;

drop policy if exists "site content public read" on public.site_content;

create policy "site content public read" on public.site_content for select using (true);

drop policy if exists "teacher manages site content" on public.site_content;

drop policy if exists "teacher manages site content" on public.site_content;

create policy "teacher manages site content" on public.site_content for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop trigger if exists audit_site_content on public.site_content;

create trigger audit_site_content after insert or update or delete on public.site_content
  for each row execute function public.log_change();

drop policy if exists "site images public read" on storage.objects;

drop policy if exists "site images public read" on storage.objects;

create policy "site images public read" on storage.objects for select using (bucket_id = 'site');

drop policy if exists "teacher uploads site images" on storage.objects;

drop policy if exists "teacher uploads site images" on storage.objects;

create policy "teacher uploads site images" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.is_teacher());

drop policy if exists "teacher updates site images" on storage.objects;

drop policy if exists "teacher updates site images" on storage.objects;

create policy "teacher updates site images" on storage.objects for update to authenticated
  using (bucket_id = 'site' and public.is_teacher());

drop policy if exists "teacher deletes site images" on storage.objects;

drop policy if exists "teacher deletes site images" on storage.objects;

create policy "teacher deletes site images" on storage.objects for delete to authenticated
  using (bucket_id = 'site' and public.is_teacher());

drop policy if exists "teacher reads enrolled profiles" on public.profiles;

drop policy if exists "teacher reads enrolled profiles" on public.profiles;

create policy "teacher reads enrolled profiles" on public.profiles
  for select to authenticated
  using (public.is_teacher() and exists (
    select 1 from public.enrollments e join public.groups g on g.id = e.group_id
    where e.student_id = profiles.id and g.teacher_id = auth.uid()));


-- تحقق: 39 سياسة
select count(*) as policies from pg_policies where schemaname = 'public';
