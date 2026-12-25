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
