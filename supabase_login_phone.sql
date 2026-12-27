-- ============================================================
-- الدخول بالموبايل + خانة الصف ورقم ولي الأمر في التسجيل
-- شغّله مرة واحدة في Supabase SQL Editor. إعادة تشغيله آمنة.
--   1) عمودين جديدين في profiles: grade و parent_phone
--   2) handle_new_user بيقراهم من بيانات التسجيل
--   3) دالة email_for_phone: بترجع بريد الحساب من رقم الموبايل
--      (بحد أقصى 8 محاولات لكل رقم في 10 دقايق)
--   4) المواعيد القديمة اللي من غير ص/م بتتظبط على "م"
-- ============================================================
alter table public.profiles add column if not exists grade text;
alter table public.profiles add column if not exists parent_phone text;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $fn$
begin
  insert into public.profiles(id,name,phone,email,role,grade,parent_phone)
  values(new.id,
         coalesce(new.raw_user_meta_data->>'name',''),
         new.raw_user_meta_data->>'phone',
         new.email,
         'student',
         nullif(trim(coalesce(new.raw_user_meta_data->>'grade','')),''),
         nullif(trim(coalesce(new.raw_user_meta_data->>'parent_phone','')),''))
  on conflict(id) do nothing;
  return new;
end; $fn$;

create or replace function public.norm_phone(p text) returns text language sql immutable as $fn$
  select case
    when v = '' then null
    when v like '00%' then substr(v,3)
    when v like '0%' then '20' || substr(v,2)
    when length(v) = 10 and v like '1%' then '20' || v
    else v end
  from (select regexp_replace(coalesce(p,''),'\D','','g') as v) s;
$fn$;

create table if not exists public.login_lookups(id bigserial primary key, phone text not null, created_at timestamptz not null default now());
create index if not exists login_lookups_phone_idx on public.login_lookups(phone, created_at desc);
alter table public.login_lookups enable row level security;

create or replace function public.email_for_phone(p_phone text) returns text
language plpgsql security definer set search_path=public as $fn$
declare v text; v_email text; v_recent int;
begin
  v := public.norm_phone(p_phone);
  if v is null or length(v) < 10 then return null; end if;
  select count(*) into v_recent from public.login_lookups where phone = v and created_at > now() - interval '10 minutes';
  if v_recent >= 8 then raise exception 'محاولات دخول كتير. استنى عشر دقايق وجرب تاني.'; end if;
  insert into public.login_lookups(phone) values (v);
  select email into v_email from public.profiles
   where public.norm_phone(phone) = v and email is not null
   order by created_at limit 1;
  return v_email;
end; $fn$;

grant execute on function public.email_for_phone(text) to anon, authenticated;
grant execute on function public.norm_phone(text) to anon, authenticated;

update public.groups set
  schedule = case when schedule ~ '(ص|م)\s*$' then schedule else rtrim(schedule) || ' م' end,
  name     = case when name ~ '(ص|م)\s*$' then name else rtrim(name) || ' م' end
where schedule is not null and btrim(schedule) <> '';
