-- ==========================================================================
-- المرحلة 2: التسجيل بالصف ورقم ولي الأمر، الدخول بالموبايل، ربط ولي الأمر
-- بالموبايل، الامتحانات، الملازم والفيديوهات، أسئلة الطلاب، وصلاحيات السكرتارية
-- الملف قابل لإعادة التشغيل (if not exists / drop policy if exists).
-- ==========================================================================

-- ---------- 1) أعمدة جديدة على البروفايل ----------
alter table public.profiles add column if not exists grade text;
alter table public.profiles add column if not exists parent_phone text;

-- ---------- 2) الملازم: نوع الملف (ملزمة / فيديو / رابط) ----------
alter table public.materials add column if not exists kind text not null default 'file';
alter table public.materials add column if not exists note text;
do $$ begin
  alter table public.materials add constraint materials_kind_chk check (kind in ('file','video','booklet','link'));
exception when duplicate_object then null; end $$;

-- ---------- 3) الامتحانات ودرجاتها ----------
create table if not exists public.exams(
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null,
  total numeric(8,2) not null default 20 check (total > 0),
  exam_date date,
  published boolean not null default false,
  notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists public.exam_scores(
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score numeric(8,2) not null check (score >= 0),
  graded_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (exam_id, student_id)
);
alter table public.exams enable row level security;
alter table public.exam_scores enable row level security;

drop policy if exists "exams teacher full" on public.exams;
create policy "exams teacher full" on public.exams for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
drop policy if exists "exams student read published" on public.exams;
create policy "exams student read published" on public.exams for select to authenticated
  using ((published and public.is_enrolled(group_id)) or public.parent_in_group(group_id));
drop policy if exists "exams secretary read" on public.exams;
create policy "exams secretary read" on public.exams for select to authenticated using (public.is_secretary());

drop policy if exists "exam scores teacher full" on public.exam_scores;
create policy "exam scores teacher full" on public.exam_scores for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
drop policy if exists "exam scores student read own" on public.exam_scores;
create policy "exam scores student read own" on public.exam_scores for select to authenticated
  using (student_id = auth.uid() or public.parent_of(student_id));
drop policy if exists "exam scores secretary read" on public.exam_scores;
create policy "exam scores secretary read" on public.exam_scores for select to authenticated using (public.is_secretary());

-- ---------- 4) أسئلة الطلاب (اسأل بلاسي) ----------
create table if not exists public.questions(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  body text not null check (length(trim(body)) between 3 and 2000),
  answer text,
  answered_by uuid references public.profiles(id),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.questions enable row level security;
drop policy if exists "questions student insert own" on public.questions;
create policy "questions student insert own" on public.questions for insert to authenticated
  with check (student_id = auth.uid());
drop policy if exists "questions student read own" on public.questions;
create policy "questions student read own" on public.questions for select to authenticated
  using (student_id = auth.uid());
drop policy if exists "questions teacher full" on public.questions;
create policy "questions teacher full" on public.questions for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- ---------- 5) السكرتارية: تقرأ الدرجات وماتعدلهاش ----------
drop policy if exists "secretary manages grades" on public.grades;
drop policy if exists "secretary reads grades" on public.grades;
create policy "secretary reads grades" on public.grades for select to authenticated using (public.is_secretary());

-- ---------- 6) التسجيل: الصف ورقم ولي الأمر ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,name,phone,email,role,grade,parent_phone)
  values(
    new.id,
    coalesce(new.raw_user_meta_data->>'name',''),
    new.raw_user_meta_data->>'phone',
    new.email,
    'student',
    nullif(trim(coalesce(new.raw_user_meta_data->>'grade','')),''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'parent_phone','')),'')
  )
  on conflict(id) do update set
    grade = coalesce(excluded.grade, public.profiles.grade),
    parent_phone = coalesce(excluded.parent_phone, public.profiles.parent_phone);
  return new;
end; $$;

-- ---------- 7) الدخول برقم الموبايل ----------
-- بيرجّع بريد الدخول لحساب طالب من رقمه، وده البريد اللي بيتولّد آلياً
-- (s.xxxx@students.local) فمفيش بريد حقيقي بيتكشف. أي حساب تاني بيرجع null
-- والواجهة بتقوله يدخل ببريده.
create or replace function public.login_email_for_phone(p_identifier text)
returns text language plpgsql security definer set search_path=public as $$
declare digits text; em text;
begin
  digits := regexp_replace(coalesce(p_identifier,''), '[^0-9]', '', 'g');
  if length(digits) < 10 then return null; end if;
  if left(digits,2) = '20' and length(digits) = 12 then digits := '0' || substr(digits,3); end if;
  if left(digits,1) = '1' and length(digits) = 10 then digits := '0' || digits; end if;
  select p.email into em
    from public.profiles p
   where p.role = 'student'
     and right(regexp_replace(coalesce(p.phone,''), '[^0-9]', '', 'g'), 9) = right(digits, 9)
   limit 1;
  return em;
end; $$;
grant execute on function public.login_email_for_phone(text) to anon, authenticated;

-- ---------- 8) ربط ولي الأمر بالموبايل (وبكود الطالب) ----------
create or replace function public.link_parent_by_phone(
  p_phone text, p_student_id uuid, p_relation text default null, p_name text default null
) returns jsonb
language plpgsql security definer set search_path=public, extensions as $$
declare
  uid uuid := gen_random_uuid();
  pid uuid;
  prole text;
  pname text;
  digits text;
  em text;
  local_phone text;
  sname text;
  created boolean := false;
  out jsonb;
begin
  if not public.is_staff() then
    raise exception 'ربط ولي الأمر للسكرتارية والمدرس بس';
  end if;
  select p.name into sname from public.profiles p where p.id = p_student_id and p.role = 'student';
  if sname is null then
    raise exception 'الطالب غير موجود';
  end if;
  digits := regexp_replace(coalesce(p_phone,''), '[^0-9]', '', 'g');
  if length(digits) < 10 then
    raise exception 'اكتب رقم موبايل صحيح لولي الأمر';
  end if;
  if left(digits,2) = '20' and length(digits) = 12 then digits := '0' || substr(digits,3); end if;
  if left(digits,1) = '1' and length(digits) = 10 then digits := '0' || digits; end if;
  local_phone := digits;

  select p.id, p.role, p.name into pid, prole, pname
    from public.profiles p
   where right(regexp_replace(coalesce(p.phone,''), '[^0-9]', '', 'g'), 9) = right(local_phone, 9)
   limit 1;

  if pid is not null then
    if prole in ('teacher','secretary') then
      raise exception 'الرقم ده تابع للمكتب، مش ممكن يتحول لولي أمر.';
    end if;
    if prole = 'student' then
      update public.profiles set role = 'parent' where id = pid;
    end if;
  else
    em := 'p.' || substr(replace(uid::text, '-', ''), 1, 12) || '@parents.local';
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                            confirmation_token, recovery_token, email_change, email_change_token_new,
                            created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
    values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', em,
            crypt(gen_random_uuid()::text || gen_random_uuid()::text, gen_salt('bf')), now(),
            '', '', '', '', now(), now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('name', coalesce(nullif(trim(coalesce(p_name,'')),''), 'ولي أمر ' || sname), 'email_verified', true),
            false, false);
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, 'email',
            jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), now(), now(), now());
    update public.profiles
       set name = coalesce(nullif(trim(coalesce(p_name,'')),''), 'ولي أمر ' || sname),
           phone = local_phone,
           role = 'parent',
           email = em
     where id = uid;
    pid := uid;
    created := true;
  end if;

  insert into public.parent_students (parent_id, student_id, relation)
  values (pid, p_student_id, nullif(trim(coalesce(p_relation,'')), ''))
  on conflict (parent_id, student_id) do update set relation = excluded.relation;

  select jsonb_build_object(
           'parent_id', pid,
           'name', (select name from public.profiles where id = pid),
           'email', (select email from public.profiles where id = pid),
           'phone', local_phone,
           'created', created
         ) into out;
  return out;
end; $$;
grant execute on function public.link_parent_by_phone(text,uuid,text,text) to authenticated;

-- الطالب بيربط ولي أمره بعد التسجيل لو رقم ولي الأمر اتكتب وقت التسجيل
create or replace function public.link_my_parent() returns jsonb
language plpgsql security definer set search_path=public as $$
declare
  me uuid := auth.uid();
  my_phone text;
  pid uuid;
  out jsonb;
begin
  if me is null then raise exception 'يجب تسجيل الدخول'; end if;
  select parent_phone into my_phone from public.profiles where id = me;
  if coalesce(trim(my_phone),'') = '' then return null; end if;
  select p.id into pid from public.profiles p
   where p.role = 'parent'
     and right(regexp_replace(coalesce(p.phone,''), '[^0-9]', '', 'g'), 9)
         = right(regexp_replace(my_phone, '[^0-9]', '', 'g'), 9)
   limit 1;
  if pid is null then return null; end if;
  insert into public.parent_students (parent_id, student_id)
  values (pid, me) on conflict (parent_id, student_id) do nothing;
  select jsonb_build_object('parent_id', pid, 'name', (select name from public.profiles where id = pid)) into out;
  return out;
end; $$;
grant execute on function public.link_my_parent() to authenticated;

-- ---------- 9) صلاحيات جديدة على الأعمدة (الطالب يعدل بياناته الشخصية بس) ----------
drop policy if exists "profile self update" on public.profiles;
create policy "profile self update" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = 'student');

-- ---------- 10) باكت الملازم ----------
insert into storage.buckets (id, name, public)
values ('materials', 'materials', true)
on conflict (id) do nothing;

drop policy if exists "materials bucket read" on storage.objects;
create policy "materials bucket read" on storage.objects for select
  using (bucket_id = 'materials');
drop policy if exists "materials bucket teacher write" on storage.objects;
create policy "materials bucket teacher write" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.is_teacher());
drop policy if exists "materials bucket teacher update" on storage.objects;
create policy "materials bucket teacher update" on storage.objects for update to authenticated
  using (bucket_id = 'materials' and public.is_teacher());
drop policy if exists "materials bucket teacher delete" on storage.objects;
create policy "materials bucket teacher delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.is_teacher());

-- ---------- 11) بيانات الموقع ----------
update public.profiles set name = 'د محمود بلاسي' where email = 'blasi336@gmail.com' and (name is null or name = 'Mahmoud Gamal');
update public.settings set value = '01018157098' where key = 'contact_phone' and coalesce(value,'') = '';
update public.settings set value = 'الأول الثانوي - العلوم المتكاملة|الثاني البكالوريا - الفيزياء|الثالث الثانوي - الفيزياء' where key = 'stages';
insert into public.site_content (key, value, kind, label)
values ('contact.whatsapp', '201018157098', 'text', 'رقم الواتساب')
on conflict (key) do update set value = coalesce(nullif(public.site_content.value,''), excluded.value);

-- توحيد اسم الصف على «الثالث الثانوي» وأخواته
update public.groups set grade = replace(replace(grade, 'تالتة بكالوريا', 'الثالث الثانوي'), 'تانية بكالوريا', 'الثاني البكالوريا')
 where grade like '%بكالوريا%';
update public.groups set grade = replace(grade, 'أولى ثانوي', 'الأول الثانوي') where grade like 'أولى ثانوي%';

-- ---------- 12) فحص سريع ----------
select
  (select count(*) from public.exams) exams,
  (select count(*) from public.questions) questions,
  (select count(*) from public.materials) materials,
  (select count(*) from public.groups where grade like '%الثالث الثانوي%') third_grade_groups;

-- ---------- 13) كلمة مرور مؤقتة لحساب ولي أمر جديد ----------
create or replace function public.set_parent_temp_password(p_parent_id uuid, p_password text)
returns void language plpgsql security definer set search_path=public, extensions as $$
begin
  if not public.is_staff() then raise exception 'الصلاحية للسكرتارية والمدرس بس'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'كلمة المرور لازم 6 حروف على الأقل'; end if;
  if not exists (select 1 from public.profiles where id = p_parent_id and role = 'parent') then
    raise exception 'الحساب ده مش ولي أمر';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_parent_id;
end; $$;
grant execute on function public.set_parent_temp_password(uuid, text) to authenticated;

-- ---------- 14) الأخبار والإعلانات ----------
create table if not exists public.announcements(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  kind text not null default 'news',
  audience text not null default 'all',
  published boolean not null default true,
  pinned boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
do $$ begin
  alter table public.announcements add constraint announcements_kind_chk check (kind in ('news','exam','session','material','competition'));
exception when duplicate_object then null; end $$;
alter table public.announcements enable row level security;
drop policy if exists "announcements public read" on public.announcements;
create policy "announcements public read" on public.announcements for select using (published);
drop policy if exists "announcements teacher full" on public.announcements;
create policy "announcements teacher full" on public.announcements for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- ---------- 15) أسئلة الطلاب: صورة المسألة وحالة السؤال ----------
alter table public.questions add column if not exists image_url text;
alter table public.questions add column if not exists status text not null default 'new';
do $$ begin
  alter table public.questions add constraint questions_status_chk check (status in ('new','answering','answered'));
exception when duplicate_object then null; end $$;

-- ---------- 16) صورة الطالب ----------
alter table public.profiles add column if not exists avatar_url text;

-- ---------- 17) عرض المجموعات للزوار: المواعيد والأماكن المتاحة ----------
create or replace view public.group_public as
select g.id, g.name, g.grade, g.schedule, g.price, g.capacity, g.created_at,
       (select count(*) from public.enrollments e where e.group_id = g.id) as students
  from public.groups g;
grant select on public.group_public to anon, authenticated;

-- ---------- 18) صور الطلبة في باكت الموقع ----------
drop policy if exists "site bucket avatars" on storage.objects;
create policy "site bucket avatars" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and (storage.foldername(name))[1] = 'avatars');
drop policy if exists "site bucket avatars update" on storage.objects;
create policy "site bucket avatars update" on storage.objects for update to authenticated
  using (bucket_id = 'site' and (storage.foldername(name))[1] = 'avatars');

-- ---------- 19) صور أسئلة الطلبة ----------
drop policy if exists "questions images upload" on storage.objects;
create policy "questions images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = 'questions');

-- ---------- 20) إعدادات عامة للزوار (المراحل والعملة بس) ----------
create or replace view public.public_settings as
  select key, value from public.settings where key in ('stages','currency','brand','tagline');
grant select on public.public_settings to anon, authenticated;
