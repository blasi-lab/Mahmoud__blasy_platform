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
create policy "parent reads own links" on public.parent_students
  for select to authenticated using (parent_id = auth.uid());

drop policy if exists "staff manages parent links" on public.parent_students;
create policy "staff manages parent links" on public.parent_students
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "parent reads child profile" on public.profiles;
create policy "parent reads child profile" on public.profiles
  for select to authenticated using (public.parent_of(id));

drop policy if exists "parent reads child enrollment" on public.enrollments;
create policy "parent reads child enrollment" on public.enrollments
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child groups" on public.groups;
create policy "parent reads child groups" on public.groups
  for select to authenticated using (public.parent_in_group(id));

drop policy if exists "parent reads child sessions" on public.sessions;
create policy "parent reads child sessions" on public.sessions
  for select to authenticated using (public.parent_in_group(group_id));

drop policy if exists "parent reads child attendance" on public.attendance;
create policy "parent reads child attendance" on public.attendance
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child grades" on public.grades;
create policy "parent reads child grades" on public.grades
  for select to authenticated using (public.parent_of(student_id));

drop policy if exists "parent reads child payments" on public.payments;
create policy "parent reads child payments" on public.payments
  for select to authenticated using (public.parent_of(student_id));

-- 5) تأكيد النتيجة
select role, count(*) as accounts from public.profiles group by role order by role;
