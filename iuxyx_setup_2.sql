-- الجزء ٢ من ٤ — الدوال والمشغلات
-- منصة د محمود بلاسي — مشروع iuxyxgvuhxurdgpididu
-- شغّل الأجزاء بالترتيب ١ ثم ٢ ثم ٣ ثم ٤. كل جزء آمن لو شغّلته أكتر من مرة.

-- تأكيد إن الجزء الأول اشتغل
do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'شغّل الجزء ١ من ٤ الأول: الجداول مش موجودة.';
  end if;
end $$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('teacher','secretary')
  );
$$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,name,phone,email,role) values(new.id,coalesce(new.raw_user_meta_data->>'name',''),new.raw_user_meta_data->>'phone',new.email,'student') on conflict(id) do nothing; return new; end; $$;

create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='teacher'); $$;

create or replace function public.teaches_group(gid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.groups where id=gid and teacher_id=auth.uid()); $$;

create or replace function public.is_enrolled(gid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.enrollments where group_id=gid and student_id=auth.uid()); $$;

create or replace function public.enroll_self_in_group(p_group_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if; insert into public.enrollments(student_id,group_id) values(auth.uid(),p_group_id) on conflict do nothing; end; $$;

create or replace function public.add_student_to_group(p_email text,p_group_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare sid uuid; begin if not public.teaches_group(p_group_id) then raise exception 'لا تملك صلاحية لهذه المجموعة'; end if; select id into sid from public.profiles where lower(email)=lower(trim(p_email)) and role='student'; if sid is null then raise exception 'لم نعثر على حساب طالب بهذا البريد'; end if; insert into public.enrollments(student_id,group_id) values(sid,p_group_id) on conflict do nothing; end; $$;

create or replace function public.award_student_xp(p_student_id uuid,p_group_id uuid,p_xp integer,p_reason text) returns void language plpgsql security definer set search_path=public as $$ begin if not public.teaches_group(p_group_id) then raise exception 'لا تملك صلاحية لهذه المجموعة'; end if; if not exists(select 1 from public.enrollments where student_id=p_student_id and group_id=p_group_id) then raise exception 'الطالب غير مسجل في المجموعة'; end if; if p_xp<1 or p_xp>500 then raise exception 'قيمة النقاط غير صحيحة'; end if; insert into public.student_points(student_id,xp,reason,awarded_by) values(p_student_id,p_xp,p_reason,auth.uid()); end; $$;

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

create or replace function public.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.enrollments e
    join public.groups g on g.id = e.group_id
    where e.student_id = p_student and g.teacher_id = auth.uid()
  );
$$;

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

drop function if exists public.ensure_profile();

drop function if exists public.get_leaderboard(integer);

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


-- تحقق سريع: المفروض 25 دالة على الأقل
select count(*) as functions
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public';
