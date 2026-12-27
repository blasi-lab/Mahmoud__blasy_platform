-- ============================================================
-- iuxyx_setup.sql - إعداد مشروع Supabase الخاص بمنصة د محمود بلاسي
-- المشروع: iuxyxgvuhxurdgpididu
--
-- شغّله مرة واحدة في: Dashboard > SQL Editor > New query ثم اضغط Run.
-- آمن لو شغّلته أكتر من مرة.
--
-- اللي بيعمله:
--   * يبني الجداول والدوال والسياسات اللي التطبيق الحالي محتاجها
--   * يضيف الدالتين ensure_profile و get_leaderboard
--   * يدّي service_role صلاحيات كاملة على schema public
--   * يخلي حساب blasi336@gmail.com دوره teacher
--
-- آخره استعلام تحقق بيرجّع أرقام: عدد الجداول والدوال والمدرسين.
-- ============================================================

create extension if not exists pgcrypto;

-- دالة مساعدة: هل المستخدم الحالي مدرس أو سكرتارية؟
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('teacher','secretary')
  );
$$;
grant execute on function public.is_staff() to authenticated;


-- ============================================================
-- 1) الأساس: الجداول والدوال وسياسات RLS  [supabase_fixed.sql]
-- ============================================================

-- نسخة معدلة: يمكن إعادة تشغيل سياسات الصلاحيات دون خطأ التكرار.
create extension if not exists pgcrypto;
create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,name text not null default '',phone text,email text unique,role text not null default 'student' check(role in ('teacher','student','secretary')),created_at timestamptz not null default now());
create table if not exists public.groups(id uuid primary key default gen_random_uuid(),name text not null,grade text,price numeric(10,2) not null default 0 check(price>=0),schedule text,teacher_id uuid not null references public.profiles(id),created_at timestamptz not null default now());
create table if not exists public.enrollments(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,group_id uuid not null references public.groups(id) on delete cascade,created_at timestamptz not null default now(),unique(student_id,group_id));
create table if not exists public.sessions(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.groups(id) on delete cascade,date date not null,topic text,created_at timestamptz not null default now());
create table if not exists public.attendance(id uuid primary key default gen_random_uuid(),session_id uuid not null references public.sessions(id) on delete cascade,student_id uuid not null references public.profiles(id) on delete cascade,status text not null check(status in ('present','absent','late')),marked_by uuid references public.profiles(id),created_at timestamptz not null default now(),unique(session_id,student_id));
create table if not exists public.materials(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.groups(id) on delete cascade,title text not null,file_url text not null,visible_to_students boolean not null default false,uploaded_by uuid references public.profiles(id),created_at timestamptz not null default now());
create table if not exists public.payments(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id),group_id uuid not null references public.groups(id),amount numeric(10,2) not null check(amount>0),paid_at date not null default current_date,recorded_by uuid references public.profiles(id),created_at timestamptz not null default now());
create table if not exists public.grades(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,group_id uuid not null references public.groups(id) on delete cascade,title text not null,score numeric(8,2) not null check(score>=0),total numeric(8,2) not null check(total>0 and score<=total),created_by uuid references public.profiles(id),created_at timestamptz not null default now());
create table if not exists public.student_points(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,xp integer not null check(xp>0),reason text not null,awarded_by uuid references public.profiles(id),created_at timestamptz not null default now());
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,name,phone,email,role) values(new.id,coalesce(new.raw_user_meta_data->>'name',''),new.raw_user_meta_data->>'phone',new.email,'student') on conflict(id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='teacher'); $$;
create or replace function public.teaches_group(gid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.groups where id=gid and teacher_id=auth.uid()); $$;
create or replace function public.is_enrolled(gid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.enrollments where group_id=gid and student_id=auth.uid()); $$;
create or replace function public.enroll_self_in_group(p_group_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if; insert into public.enrollments(student_id,group_id) values(auth.uid(),p_group_id) on conflict do nothing; end; $$;
grant execute on function public.enroll_self_in_group(uuid) to authenticated;
create or replace function public.add_student_to_group(p_email text,p_group_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare sid uuid; begin if not public.teaches_group(p_group_id) then raise exception 'لا تملك صلاحية لهذه المجموعة'; end if; select id into sid from public.profiles where lower(email)=lower(trim(p_email)) and role='student'; if sid is null then raise exception 'لم نعثر على حساب طالب بهذا البريد'; end if; insert into public.enrollments(student_id,group_id) values(sid,p_group_id) on conflict do nothing; end; $$;
grant execute on function public.add_student_to_group(text,uuid) to authenticated;
create or replace function public.award_student_xp(p_student_id uuid,p_group_id uuid,p_xp integer,p_reason text) returns void language plpgsql security definer set search_path=public as $$ begin if not public.teaches_group(p_group_id) then raise exception 'لا تملك صلاحية لهذه المجموعة'; end if; if not exists(select 1 from public.enrollments where student_id=p_student_id and group_id=p_group_id) then raise exception 'الطالب غير مسجل في المجموعة'; end if; if p_xp<1 or p_xp>500 then raise exception 'قيمة النقاط غير صحيحة'; end if; insert into public.student_points(student_id,xp,reason,awarded_by) values(p_student_id,p_xp,p_reason,auth.uid()); end; $$;
grant execute on function public.award_student_xp(uuid,uuid,integer,text) to authenticated;
drop view if exists public.student_leaderboard cascade;
create view public.student_leaderboard as select p.id student_id,p.name,coalesce(sum(sp.xp),0)::integer xp,rank() over(order by coalesce(sum(sp.xp),0) desc)::integer rank from public.profiles p left join public.student_points sp on sp.student_id=p.id where p.role='student' group by p.id,p.name;
grant select on public.student_leaderboard to authenticated;
alter table public.profiles enable row level security; alter table public.groups enable row level security; alter table public.enrollments enable row level security; alter table public.sessions enable row level security; alter table public.attendance enable row level security; alter table public.materials enable row level security; alter table public.payments enable row level security; alter table public.grades enable row level security; alter table public.student_points enable row level security;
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
-- بعد تسجيل حساب المدرس الأول، نفذ هذا السطر مع بريده الحقيقي:
-- update public.profiles set role='teacher' where email='teacher@example.com';


-- ============================================================
-- 2) صلاحيات الأدوار: set_user_role و remove_user  [supabase_permissions.sql]
-- ============================================================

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

-- المدرس يعدّل أي حساب ما عدا حساب مدرس تاني
drop policy if exists "teacher updates accounts" on public.profiles;
drop policy if exists "teacher updates accounts" on public.profiles;
create policy "teacher updates accounts" on public.profiles
  for update to authenticated
  using (public.is_teacher() and role <> 'teacher')
  with check (role in ('student', 'secretary', 'parent'));

-- 3) السكرتارية: تعديل بيانات الطلاب بس، وممنوع تغيير الأدوار
drop policy if exists "secretary updates students" on public.profiles;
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


-- ============================================================
-- 3) التعديل من الواجهة وحالة الدفعة والبيانات التجريبية  [supabase_editing.sql]
-- ============================================================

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

-- 4) تعديل بيانات الطالب (الاسم والموبايل)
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


-- ============================================================
-- 4) إضافة طالب بدون بريد + الأرصدة + سعة المجموعة + الكل حاضر  [supabase_students_balances.sql]
-- ============================================================

-- ============================================================
-- الطلاب من غير بريد + رصيد مستحق لكل طالب + سعة المجموعة + الكل حاضر
-- ينفّذ مرة واحدة على المشروع الحالي
-- ============================================================

-- 1) سعة المجموعة (اختيارية)
alter table public.groups add column if not exists capacity int;
alter table public.groups drop constraint if exists groups_capacity_check;
alter table public.groups add constraint groups_capacity_check check (capacity is null or capacity > 0);

-- 2) إنشاء طالب بالاسم والموبايل والمجموعة في نداء واحد، من غير بريد
--    البريد الداخلي ثابت الشكل وبس، مش بيتعرض ولا بيتعدّل، والباسورد عشوائي
--    فمحدش يقدر يدخل بالحساب ده غير لما المدرس يعمل له كلمة مرور.
create or replace function public.create_student(p_name text, p_phone text, p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := gen_random_uuid();
  em text;
  gname text;
  gprice numeric;
  out jsonb;
begin
  if not public.is_staff() then
    raise exception 'إضافة الطلاب للسكرتارية والمدرس بس';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'اسم الطالب مطلوب';
  end if;

  select g.name, g.price into gname, gprice from public.groups g where g.id = p_group_id;
  if gname is null then
    raise exception 'المجموعة غير موجودة';
  end if;

  em := 's.' || substr(replace(uid::text, '-', ''), 1, 12) || '@students.local';

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', em,
          crypt(gen_random_uuid()::text || gen_random_uuid()::text, gen_salt('bf')), now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('name', trim(p_name), 'email_verified', true), false, false);

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, 'email',
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), now(), now(), now());

  update public.profiles
     set name = trim(p_name),
         phone = nullif(trim(coalesce(p_phone, '')), ''),
         role = 'student',
         email = em
   where id = uid;

  insert into public.enrollments (student_id, group_id, registered_by)
  values (uid, p_group_id, auth.uid());

  select jsonb_build_object(
           'id', p.id,
           'name', p.name,
           'phone', p.phone,
           'qr_code', p.qr_code,
           'group_id', p_group_id,
           'group_name', gname,
           'price', gprice
         )
    into out
    from public.profiles p
   where p.id = uid;

  return out;
end $$;

grant execute on function public.create_student(text, text, uuid) to authenticated;

-- 3) رصيد كل طالب: سعر المجموعة × عدد الشهور من التسجيل − المدفوع
--    security_invoker عشان RLS الجداول الأصلية تفضل شغالة (الطالب ما يشوفش غيره)
drop view if exists public.student_balances cascade;
create view public.student_balances
with (security_invoker = true) as
with base as (
  select e.id as enrollment_id,
         e.student_id,
         e.group_id,
         e.created_at::date as enrolled_on,
         g.price,
         g.name as group_name
    from public.enrollments e
    join public.groups g on g.id = e.group_id
), months as (
  select b.*,
         greatest(1,
           (extract(year from age(current_date, b.enrolled_on))::int * 12)
           + extract(month from age(current_date, b.enrolled_on))::int
           + 1
         ) as months
    from base b
), paid as (
  select p.student_id, p.group_id, coalesce(sum(p.amount), 0) as paid_total
    from public.payments p
   where p.status = 'paid'
   group by p.student_id, p.group_id
)
select m.student_id,
       m.group_id,
       m.group_name,
       m.price,
       m.enrolled_on,
       m.months,
       m.price * m.months as due_total,
       coalesce(pd.paid_total, 0) as paid_total,
       m.price * m.months - coalesce(pd.paid_total, 0) as balance,
       (m.enrolled_on + (m.months || ' months')::interval)::date as due_date
  from months m
  left join paid pd on pd.student_id = m.student_id and pd.group_id = m.group_id;

-- 4) عدد الطلاب وآخر حصة لكل مجموعة
drop view if exists public.group_stats cascade;
create view public.group_stats
with (security_invoker = true) as
select g.id as group_id,
       g.capacity,
       (select count(*) from public.enrollments e where e.group_id = g.id) as students,
       (select max(s.date) from public.sessions s where s.group_id = g.id) as last_session
  from public.groups g;

-- 5) الكل حاضر لحصة: كل طالب في المجموعة يتحول حاضر، وبعدها يعدّل الاستثناءات
create or replace function public.mark_all_present(p_session_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  gid uuid;
  n int := 0;
begin
  if not public.is_staff() then
    raise exception 'تسجيل الحضور للسكرتارية والمدرس بس';
  end if;
  select s.group_id into gid from public.sessions s where s.id = p_session_id;
  if gid is null then
    raise exception 'الحصة غير موجودة';
  end if;

  insert into public.attendance (session_id, student_id, status, marked_by)
  select p_session_id, e.student_id, 'present', auth.uid()
    from public.enrollments e
   where e.group_id = gid
  on conflict (session_id, student_id)
  do update set status = 'present', marked_by = excluded.marked_by;

  get diagnostics n = row_count;
  return n;
end $$;

grant execute on function public.mark_all_present(uuid) to authenticated;

-- 6) مفاتيح الإعدادات الجديدة
insert into public.settings (key, value) values ('contact_phone', '')
  on conflict (key) do nothing;
insert into public.settings (key, value) values ('payment_note', '')
  on conflict (key) do nothing;

select 'ok' as result;


-- 7) صلاحيات القراءة للعروض الجديدة (RLS الجداول الأصلية هي اللي بتحمي الصفوف)
grant select on public.student_balances to authenticated;
grant select on public.group_stats to authenticated;


-- ============================================================
-- 5) أولياء الأمور  [supabase_parents.sql]
-- ============================================================

-- ============================================================
-- د محمود بلاسي - دور ولي الأمر وربطه بالطالب
-- شغّل الملف ده مرة واحدة في SQL Editor بعد supabase_secretary_final.sql.
-- آمن لو شغّلته أكتر من مرة.
-- ============================================================

-- 1) السماح بدور parent في جدول الحسابات
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('teacher', 'student', 'secretary', 'parent'));

-- 2) جدول الربط بين ولي الأمر والطالب
create table if not exists public.parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  relation text,
  created_at timestamptz not null default now(),
  unique (parent_id, student_id)
);

create index if not exists parent_students_parent_idx on public.parent_students (parent_id);
create index if not exists parent_students_student_idx on public.parent_students (student_id);

alter table public.parent_students enable row level security;

grant select, insert, update, delete on public.parent_students to authenticated;

-- 3) دوال مساعدة (security definer عشان مفيش تعارض في السياسات)
create or replace function public.is_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'parent');
$$;

create or replace function public.parent_of(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.parent_students where parent_id = auth.uid() and student_id = p_student);
$$;

create or replace function public.parent_in_group(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1
    from public.enrollments e
    join public.parent_students ps on ps.student_id = e.student_id
    where e.group_id = p_group and ps.parent_id = auth.uid()
  );
$$;

-- ربط ولي أمر بطالب. السكرتارية والمدرس بس.
create or replace function public.link_parent(p_email text, p_student_id uuid, p_relation text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid; prole text;
begin
  if not public.is_staff() then
    raise exception 'الربط متاح للسكرتارية والمدرس بس';
  end if;
  if not exists(select 1 from public.profiles where id = p_student_id and role = 'student') then
    raise exception 'الطالب غير موجود';
  end if;
  select id, role into pid, prole from public.profiles where lower(email) = lower(trim(p_email));
  if pid is null then
    raise exception 'مفيش حساب بالبريد ده. خلي ولي الأمر يعمل حساب على المنصة الأول.';
  end if;
  if prole in ('teacher', 'secretary') then
    raise exception 'الحساب ده تابع للمكتب، مش ممكن يتحول لولي أمر.';
  end if;
  if prole = 'student' then
    update public.profiles set role = 'parent' where id = pid;
  end if;
  insert into public.parent_students (parent_id, student_id, relation)
  values (pid, p_student_id, nullif(trim(coalesce(p_relation, '')), ''))
  on conflict (parent_id, student_id) do update set relation = excluded.relation;
end $$;

grant execute on function public.is_parent() to authenticated;
grant execute on function public.parent_of(uuid) to authenticated;
grant execute on function public.parent_in_group(uuid) to authenticated;
grant execute on function public.link_parent(text, uuid, text) to authenticated;

-- 4) سياسات ولي الأمر: يشوف ابنه بس، ومفيش أي كتابة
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

-- 5) تأكيد النتيجة
select role, count(*) as accounts from public.profiles group by role order by role;


-- ============================================================
-- 6) السكرتارية: الشيفتات والتارجت  [supabase_staff.sql]
-- ============================================================

-- ============================================================
-- د محمود بلاسي - حضور وانصراف السكرتارية + البونص الشهري
-- شغّل الملف ده بعد supabase_permissions.sql.
-- ============================================================

-- 1) مين اللي سجّل الطالب في المجموعة (عشان نحسب شغل السكرتارية من الداتا نفسها)
alter table public.enrollments add column if not exists registered_by uuid references public.profiles(id);

-- 2) سجل الحضور والانصراف
create table if not exists public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  note text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, work_date)
);
create index if not exists staff_shifts_date_idx on public.staff_shifts (work_date desc);
alter table public.staff_shifts enable row level security;
grant select, insert, update, delete on public.staff_shifts to authenticated;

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

-- 3) تارجت وبونص كل سكرتير في الشهر (المدرس بيحدده)
create table if not exists public.staff_targets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  month text not null,
  target_students integer not null default 0,
  target_payments numeric(10,2) not null default 0,
  target_sessions integer not null default 0,
  bonus_amount numeric(10,2) not null default 0,
  override_students integer,
  override_payments numeric(10,2),
  override_sessions integer,
  override_bonus numeric(10,2),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, month)
);
alter table public.staff_targets enable row level security;
grant select, insert, update, delete on public.staff_targets to authenticated;

drop policy if exists "secretary reads own target" on public.staff_targets;
drop policy if exists "secretary reads own target" on public.staff_targets;
create policy "secretary reads own target" on public.staff_targets
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "teacher manages targets" on public.staff_targets;
drop policy if exists "teacher manages targets" on public.staff_targets;
create policy "teacher manages targets" on public.staff_targets
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- 4) أرقام الشهر لكل سكرتير، محسوبة من الداتا نفسها
create or replace function public.staff_month_stats(p_month text default to_char(current_date, 'YYYY-MM'))
returns table (profile_id uuid, name text, email text, students_added bigint, payments_collected bigint, payments_total numeric, sessions_marked bigint)
language sql stable security definer set search_path = public as $$
  with m as (
    select to_date(p_month || '-01', 'YYYY-MM-DD') as d0,
           (to_date(p_month || '-01', 'YYYY-MM-DD') + interval '1 month') as d1
  )
  select p.id, p.name, p.email,
    (select count(*) from public.enrollments e, m where e.registered_by = p.id and e.created_at >= m.d0 and e.created_at < m.d1),
    (select count(*) from public.payments pay, m where pay.recorded_by = p.id and pay.paid_at >= m.d0::date and pay.paid_at < m.d1::date),
    (select coalesce(sum(pay.amount), 0) from public.payments pay, m where pay.recorded_by = p.id and pay.paid_at >= m.d0::date and pay.paid_at < m.d1::date),
    (select count(distinct a.session_id) from public.attendance a, m where a.marked_by = p.id and a.created_at >= m.d0 and a.created_at < m.d1)
  from public.profiles p
  where p.role = 'secretary' and public.is_staff()
  order by p.name;
$$;
grant execute on function public.staff_month_stats(text) to authenticated;

-- 5) تأكيد
select column_name from information_schema.columns where table_name = 'staff_shifts' order by ordinal_position;


-- ============================================================
-- 7) إنشاء حسابات السكرتارية وإعادة تعيين كلمة المرور  [supabase_staff_accounts.sql]
-- ============================================================

create or replace function public.create_staff(p_name text, p_email text, p_password text, p_role text default 'secretary')
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := gen_random_uuid(); em text := lower(trim(p_email));
begin
  if not public.is_teacher() then raise exception 'إنشاء الحسابات للمدرس بس'; end if;
  if p_role not in ('secretary','student','parent') then raise exception 'الدور غير مسموح'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'البريد الإلكتروني غير صحيح'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'كلمة المرور لازم 6 حروف على الأقل'; end if;
  if exists(select 1 from auth.users where lower(email) = em) then raise exception 'البريد ده مستخدم بالفعل'; end if;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', em,
          crypt(p_password, gen_salt('bf')), now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', p_name, 'email_verified', true), false, false);
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, 'email',
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), now(), now(), now());
  update public.profiles set role = p_role, name = p_name, email = em where id = uid;
  return uid;
end $$;

create or replace function public.reset_user_password(p_email text, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid;
begin
  if not public.is_teacher() then raise exception 'تغيير كلمات المرور للمدرس بس'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'كلمة المرور لازم 6 حروف على الأقل'; end if;
  select id into pid from auth.users where lower(email) = lower(trim(p_email));
  if pid is null then raise exception 'مفيش حساب بالبريد ده'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = pid;
end $$;

grant execute on function public.create_staff(text, text, text, text) to authenticated;
grant execute on function public.reset_user_password(text, text) to authenticated;
select 'ok' as result;


-- ============================================================
-- 8) الإعدادات وسجل التغييرات  [supabase_audit_settings.sql]
-- ============================================================

-- ============================================================
-- د محمود بلاسي - إعدادات قابلة للتعديل + سجل التغييرات
-- شغّل الملف ده بعد supabase_qr.sql.
-- ============================================================

-- 1) إعدادات المنصة (بدل أي حاجة متحفّرة في الكود)
create table if not exists public.settings (
  key text primary key,
  value text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
insert into public.settings (key, value) values
  ('stages', 'الصف الأول الثانوي - العلوم المتكاملة|الصف الثاني الثانوي - الفيزياء|الصف الثالث الثانوي - الفيزياء'),
  ('currency', 'ج.م'),
  ('brand', 'د محمود بلاسي'),
  ('tagline', 'الفيزياء أسهل مما تتخيل')
on conflict (key) do nothing;

alter table public.settings enable row level security;
grant select, insert, update, delete on public.settings to authenticated;

drop policy if exists "staff reads settings" on public.settings;
drop policy if exists "staff reads settings" on public.settings;
create policy "staff reads settings" on public.settings for select to authenticated using (public.is_staff());

drop policy if exists "teacher manages settings" on public.settings;
drop policy if exists "teacher manages settings" on public.settings;
create policy "teacher manages settings" on public.settings for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- 2) سجل التغييرات: مين غيّر إيه وامتى
create table if not exists public.audit_log (
  id bigserial primary key,
  table_name text not null,
  row_id text,
  action text not null,
  changed_by uuid,
  changed_by_email text,
  changed_at timestamptz not null default now(),
  before jsonb,
  after jsonb
);
create index if not exists audit_log_time_idx on public.audit_log (changed_at desc);

alter table public.audit_log enable row level security;
grant select on public.audit_log to authenticated;

drop policy if exists "teacher reads audit" on public.audit_log;
drop policy if exists "teacher reads audit" on public.audit_log;
create policy "teacher reads audit" on public.audit_log for select to authenticated using (public.is_teacher());

create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid := auth.uid(); em text; rid text; before_row jsonb; after_row jsonb;
begin
  select email into em from public.profiles where id = who;
  if TG_OP = 'DELETE' then before_row := to_jsonb(OLD); else before_row := case when TG_OP = 'UPDATE' then to_jsonb(OLD) else null end; end if;
  if TG_OP <> 'DELETE' then after_row := to_jsonb(NEW); end if;
  rid := coalesce(after_row->>'id', before_row->>'id');
  insert into public.audit_log (table_name, row_id, action, changed_by, changed_by_email, before, after)
  values (TG_TABLE_NAME, rid, TG_OP, who, em, before_row, after_row);
  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end $$;

do $$
declare t text;
begin
  foreach t in array array['groups','profiles','enrollments','sessions','attendance','grades','payments','staff_shifts','staff_targets','settings']
  loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.log_change()', t);
  end loop;
end $$;

-- 3) تأكيد
select (select count(*) from public.settings) as settings, (select count(*) from public.audit_log) as audit_rows;


-- ============================================================
-- 9) محتوى الموقع وصور الواجهة (bucket اسمه site)  [supabase_site_content.sql]
-- ============================================================

create table if not exists public.site_content (
  key text primary key,
  value text,
  kind text not null default 'text',
  label text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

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

insert into public.site_content (key, value, kind, label) values
 ('hero_title_1','الفيزياء أسهل','text','العنوان - السطر الأول'),
 ('hero_title_2','مما تتخيل','text','العنوان - السطر الذهبي'),
 ('hero_sub','مع د محمود بلاسي، افهم الفكرة قبل القانون. شرح منظم، ملازم، امتحانات، ومتابعة مستمرة لمسنواتك خطوة بخطوة.','text','الوصف تحت العنوان'),
 ('hero_cta','ابدأ رحلتك','text','نص زر البداية'),
 ('hero_video','','media','فيديو الهيرو (اختياري)'),
 ('hero_poster','assets/mahmoud-3.jpg','image','صورة الهيرو')
on conflict (key) do nothing;

insert into storage.buckets (id, name, public) values ('site','site',true) on conflict (id) do nothing;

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

select (select count(*) from public.site_content) as keys, (select count(*) from storage.buckets where id='site') as bucket;


-- ============================================================
-- 10) كود QR وحضور بالمسح  [supabase_qr.sql]
-- ============================================================

-- ============================================================
-- د محمود بلاسي - كود ثابت لكل طالب + تسجيل الحضور بالباركود
-- شغّل الملف ده بعد supabase_staff.sql.
-- ============================================================

-- 1) كود ثابت لكل حساب، مش مشتق من الاسم
alter table public.profiles add column if not exists qr_code text;
update public.profiles
   set qr_code = 'STU-' || upper(substr(replace(id::text, '-', ''), 1, 10))
 where qr_code is null;
alter table public.profiles alter column qr_code set default ('STU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)));
update public.profiles set qr_code = 'STU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)) where qr_code is null;
alter table public.profiles alter column qr_code set not null;
create unique index if not exists profiles_qr_code_key on public.profiles (qr_code);

-- 2) المدرس والسكرتارية يقدروا يقرأوا الكود بتاع أي طالب (السكرتارية بتقرأ كل الطلاب أصلاً)
grant select on public.profiles to authenticated;

-- 3) تسجيل الحضور بمسح الباركود
create or replace function public.scan_attendance(p_code text, p_force boolean default false)
returns json
language plpgsql security definer set search_path = public as $$
declare
  st record; grp record; sess_id uuid; existing text;
  dow int; today_dow int := extract(dow from current_date);
  needs_confirm boolean := false; reason text := '';
begin
  if not public.is_staff() then
    raise exception 'المسح للسكرتارية والمدرس بس';
  end if;

  select p.id, p.name, p.role into st from public.profiles p where upper(p.qr_code) = upper(trim(p_code));
  if st.id is null then return json_build_object('ok', false, 'status', 'not_found'); end if;
  if st.role <> 'student' then return json_build_object('ok', false, 'status', 'not_student', 'name', st.name); end if;

  select e.group_id, g.name as group_name, g.schedule into grp
    from public.enrollments e join public.groups g on g.id = e.group_id
   where e.student_id = st.id
   order by e.created_at limit 1;
  if grp.group_id is null then
    return json_build_object('ok', false, 'status', 'no_group', 'name', st.name);
  end if;

  dow := case
    when grp.schedule like '%السبت%' then 6
    when grp.schedule like '%الأحد%' then 0
    when grp.schedule like '%الاثنين%' then 1
    when grp.schedule like '%الثلاثاء%' then 2
    when grp.schedule like '%الأربعاء%' then 3
    when grp.schedule like '%الخميس%' then 4
    when grp.schedule like '%الجمعة%' then 5
    else null end;
  if dow is not null and dow <> today_dow then
    needs_confirm := true;
    reason := 'مجموعة الطالب مش بتجتمع النهاردة (' || coalesce(grp.schedule, '') || ')';
  end if;
  if needs_confirm and not p_force then
    return json_build_object('ok', false, 'status', 'needs_confirmation', 'name', st.name,
                             'group', grp.group_name, 'reason', reason);
  end if;

  select id into sess_id from public.sessions where group_id = grp.group_id and date = current_date
   order by created_at limit 1;
  if sess_id is null then
    insert into public.sessions (group_id, date, topic) values (grp.group_id, current_date, 'حضور بالباركود')
    returning id into sess_id;
  end if;

  select status into existing from public.attendance where session_id = sess_id and student_id = st.id;
  if existing is not null then
    return json_build_object('ok', true, 'status', 'already', 'name', st.name,
                             'group', grp.group_name, 'state', existing);
  end if;

  insert into public.attendance (session_id, student_id, status, marked_by)
  values (sess_id, st.id, 'present', auth.uid());

  return json_build_object('ok', true, 'status', 'marked', 'name', st.name,
                           'group', grp.group_name, 'session', sess_id);
end $$;

grant execute on function public.scan_attendance(text, boolean) to authenticated;

-- 4) تأكيد
select count(*) as accounts, count(distinct qr_code) as codes from public.profiles;


-- ============================================================
-- 11) وقت بداية الحصة  [supabase_sessions_time.sql]
-- ============================================================

-- وقت الحصة: عمود واحد على sessions، اختياري.
-- من غيره الحصص بتتسجل بالتاريخ والموضوع بس، ومن غير ما نلمس أي بيانات موجودة.
alter table public.sessions add column if not exists start_time time;

-- بعد كده: المدرس يضيف الحصة بالتاريخ والوقت والموضوع من تاب الحضور،
-- والوقت يظهر في لوحة المدرس ولوحة الطالب ولوحة ولي الأمر.
select count(*) as sessions, count(start_time) as with_time from public.sessions;


-- ============================================================
-- 12) الدالتان اللي التطبيق بينده عليهما كخطة بديلة
-- ============================================================

create or replace function public.ensure_profile() returns void
language plpgsql security definer set search_path=public as $$
declare u auth.users%rowtype;
begin
  if auth.uid() is null then return; end if;
  select * into u from auth.users where id = auth.uid();
  if u.id is null then return; end if;
  insert into public.profiles(id,name,email,role)
  values (u.id, coalesce(u.raw_user_meta_data->>'name',''), u.email, 'student')
  on conflict (id) do nothing;
end; $$;
grant execute on function public.ensure_profile() to authenticated;

create or replace function public.get_leaderboard(p_limit integer default 5)
returns table(student_id uuid, name text, xp integer, rank integer)
language sql stable security definer set search_path=public as $$
  select p.id, p.name, coalesce(sum(sp.xp),0)::integer as xp,
         rank() over (order by coalesce(sum(sp.xp),0) desc)::integer as rank
  from public.profiles p
  left join public.student_points sp on sp.student_id = p.id
  where p.role = 'student'
  group by p.id, p.name
  order by 3 desc
  limit greatest(1, least(coalesce(p_limit,5), 50));
$$;
grant execute on function public.get_leaderboard(integer) to authenticated;

-- ============================================================
-- 13) صلاحيات service_role
-- ============================================================

grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables    in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- ============================================================
-- 13ب) تصحيح اسماء الصفوف لو كانت متسجلة بالصيغة القديمة (بكالوريا)
-- ============================================================

update public.settings
   set value = 'الصف الأول الثانوي - العلوم المتكاملة|الصف الثاني الثانوي - الفيزياء|الصف الثالث الثانوي - الفيزياء'
 where key = 'stages'
   and (value is null or value = '' or value like '%بكالوريا%');

-- ============================================================
-- 14) دور المدرس لحساب د محمود
-- ============================================================

update public.profiles
   set role = 'teacher'
 where lower(email) = lower('blasi336@gmail.com');

-- ============================================================
-- 15) تحقق
-- ============================================================

select
  (select count(*) from information_schema.tables
     where table_schema='public' and table_type='BASE TABLE')  as tables,
  (select count(*) from information_schema.views
     where table_schema='public')                              as views,
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public')                                 as functions,
  (select count(*) from public.profiles where role='teacher')  as teachers,
  (select count(*) from public.profiles)                       as profiles_total;
