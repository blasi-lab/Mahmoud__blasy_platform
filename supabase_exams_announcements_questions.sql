-- ============================================================
-- منصة د محمود بلاسي — الامتحانات والإعلانات والأسئلة
-- شغّله مرة واحدة في SQL Editor. آمن لو شغّلته أكتر من مرة.
--
-- الجداول دي التطبيق بيقرا منها أصلاً في student-dash.js،
-- ودي الأعمدة اللي الكود بيستخدمها بالظبط.
-- ============================================================

-- 1) الامتحانات
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null,
  total numeric(8,2) not null check (total > 0),
  exam_date date not null default current_date,
  published boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists exams_group_idx on public.exams (group_id);
alter table public.exams enable row level security;

-- 2) درجات الامتحانات
create table if not exists public.exam_scores (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score numeric(8,2) not null check (score >= 0),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (exam_id, student_id)
);
create index if not exists exam_scores_exam_idx on public.exam_scores (exam_id);
create index if not exists exam_scores_student_idx on public.exam_scores (student_id);
alter table public.exam_scores enable row level security;

-- 3) الإعلانات
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  kind text not null default 'news' check (kind in ('news','exam','session','material','competition')),
  published boolean not null default false,
  pinned boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;

-- 4) أسئلة الطلاب
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  body text not null,
  image_url text,
  answer text,
  status text not null default 'new' check (status in ('new','answering','answered')),
  answered_by uuid references public.profiles(id),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists questions_student_idx on public.questions (student_id);
create index if not exists questions_group_idx on public.questions (group_id);
alter table public.questions enable row level security;

-- ============================================================
-- الصلاحيات
-- ============================================================
grant select, insert, update, delete on public.exams        to authenticated;
grant select, insert, update, delete on public.exam_scores  to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.questions    to authenticated;

grant all privileges on public.exams        to service_role;
grant all privileges on public.exam_scores  to service_role;
grant all privileges on public.announcements to service_role;
grant all privileges on public.questions    to service_role;

-- ============================================================
-- سياسات الامتحانات
-- ============================================================
drop policy if exists "exams student read" on public.exams;
create policy "exams student read" on public.exams
  for select to authenticated
  using (published and public.is_enrolled(group_id));

drop policy if exists "exams parent read" on public.exams;
create policy "exams parent read" on public.exams
  for select to authenticated
  using (published and public.parent_in_group(group_id));

drop policy if exists "exams teacher manage" on public.exams;
create policy "exams teacher manage" on public.exams
  for all to authenticated
  using (public.teaches_group(group_id))
  with check (public.teaches_group(group_id));

-- ============================================================
-- سياسات الدرجات
-- ============================================================
drop policy if exists "scores student read own" on public.exam_scores;
create policy "scores student read own" on public.exam_scores
  for select to authenticated
  using (student_id = auth.uid()
         and exists (select 1 from public.exams e where e.id = exam_id and e.published));

drop policy if exists "scores parent read child" on public.exam_scores;
create policy "scores parent read child" on public.exam_scores
  for select to authenticated
  using (public.parent_of(student_id)
         and exists (select 1 from public.exams e where e.id = exam_id and e.published));

drop policy if exists "scores teacher manage" on public.exam_scores;
create policy "scores teacher manage" on public.exam_scores
  for all to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and public.teaches_group(e.group_id)))
  with check (exists (select 1 from public.exams e where e.id = exam_id and public.teaches_group(e.group_id)));

-- ============================================================
-- سياسات الإعلانات
-- ============================================================
drop policy if exists "announcements read published" on public.announcements;
create policy "announcements read published" on public.announcements
  for select to authenticated
  using (published or public.is_teacher());

drop policy if exists "announcements teacher manage" on public.announcements;
create policy "announcements teacher manage" on public.announcements
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- ============================================================
-- سياسات الأسئلة
-- ============================================================
drop policy if exists "questions student read own" on public.questions;
create policy "questions student read own" on public.questions
  for select to authenticated
  using (student_id = auth.uid());

drop policy if exists "questions student insert own" on public.questions;
create policy "questions student insert own" on public.questions
  for insert to authenticated
  with check (student_id = auth.uid());

drop policy if exists "questions teacher read" on public.questions;
create policy "questions teacher read" on public.questions
  for select to authenticated
  using (public.is_teacher() and (group_id is null or public.teaches_group(group_id)));

drop policy if exists "questions teacher update" on public.questions;
create policy "questions teacher update" on public.questions
  for update to authenticated
  using (public.is_teacher() and (group_id is null or public.teaches_group(group_id)))
  with check (public.is_teacher() and (group_id is null or public.teaches_group(group_id)));

-- ============================================================
-- تحقق
-- ============================================================
select
  (select count(*) from information_schema.tables
     where table_schema='public' and table_name in ('exams','exam_scores','announcements','questions')) as new_tables,
  (select count(*) from pg_policies
     where schemaname='public' and tablename in ('exams','exam_scores','announcements','questions')) as new_policies;
