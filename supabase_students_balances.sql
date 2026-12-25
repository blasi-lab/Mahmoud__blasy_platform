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
create or replace view public.student_balances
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
create or replace view public.group_stats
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
