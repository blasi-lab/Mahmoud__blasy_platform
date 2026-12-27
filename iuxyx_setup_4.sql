-- الجزء ٤ من ٤ — الصلاحيات والإعدادات ودور المدرس
-- منصة د محمود بلاسي — مشروع iuxyxgvuhxurdgpididu
-- شغّل الأجزاء بالترتيب ١ ثم ٢ ثم ٣ ثم ٤. كل جزء آمن لو شغّلته أكتر من مرة.

-- تأكيد إن الجزء التالت اشتغل
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'profile self read') then
    raise exception 'شغّل الجزء ٣ من ٤ الأول: سياسات الصلاحيات مش موجودة.';
  end if;
end $$;

grant execute on function public.is_staff() to authenticated;

grant execute on function public.enroll_self_in_group(uuid) to authenticated;

grant execute on function public.add_student_to_group(text,uuid) to authenticated;

grant execute on function public.award_student_xp(uuid,uuid,integer,text) to authenticated;

grant select on public.student_leaderboard to authenticated;

grant execute on function public.set_user_role(text, text) to authenticated;

grant execute on function public.remove_user(text) to authenticated;

grant execute on function public.teaches_student(uuid) to authenticated;

revoke all on function public.wipe_demo_data() from public;

grant execute on function public.wipe_demo_data() to service_role;

grant execute on function public.create_student(text, text, uuid) to authenticated;

grant execute on function public.mark_all_present(uuid) to authenticated;

insert into public.settings (key, value) values ('contact_phone', '')
  on conflict (key) do nothing;

insert into public.settings (key, value) values ('payment_note', '')
  on conflict (key) do nothing;

grant select on public.student_balances to authenticated;

grant select on public.group_stats to authenticated;

grant select, insert, update, delete on public.parent_students to authenticated;

grant execute on function public.is_parent() to authenticated;

grant execute on function public.parent_of(uuid) to authenticated;

grant execute on function public.parent_in_group(uuid) to authenticated;

grant execute on function public.link_parent(text, uuid, text) to authenticated;

grant select, insert, update, delete on public.staff_shifts to authenticated;

grant select, insert, update, delete on public.staff_targets to authenticated;

grant execute on function public.staff_month_stats(text) to authenticated;

grant execute on function public.create_staff(text, text, text, text) to authenticated;

grant execute on function public.reset_user_password(text, text) to authenticated;

insert into public.settings (key, value) values
  ('stages', 'الصف الأول الثانوي - العلوم المتكاملة|الصف الثاني الثانوي - الفيزياء|الصف الثالث الثانوي - الفيزياء'),
  ('currency', 'ج.م'),
  ('brand', 'د محمود بلاسي'),
  ('tagline', 'الفيزياء أسهل مما تتخيل')
on conflict (key) do nothing;

grant select, insert, update, delete on public.settings to authenticated;

grant select on public.audit_log to authenticated;

grant select on public.site_content to anon, authenticated;

grant insert, update, delete on public.site_content to authenticated;

insert into public.site_content (key, value, kind, label) values
 ('hero_title_1','الفيزياء أسهل','text','العنوان - السطر الأول'),
 ('hero_title_2','مما تتخيل','text','العنوان - السطر الذهبي'),
 ('hero_sub','مع د محمود بلاسي، افهم الفكرة قبل القانون. شرح منظم، ملازم، امتحانات، ومتابعة مستمرة لمسنواتك خطوة بخطوة.','text','الوصف تحت العنوان'),
 ('hero_cta','ابدأ رحلتك','text','نص زر البداية'),
 ('hero_video','','media','فيديو الهيرو (اختياري)'),
 ('hero_poster','assets/mahmoud-3.jpg','image','صورة الهيرو')
on conflict (key) do nothing;

update public.profiles
   set qr_code = 'STU-' || upper(substr(replace(id::text, '-', ''), 1, 10))
 where qr_code is null;

update public.profiles set qr_code = 'STU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)) where qr_code is null;

grant select on public.profiles to authenticated;

grant execute on function public.scan_attendance(text, boolean) to authenticated;

grant execute on function public.ensure_profile() to authenticated;

grant execute on function public.get_leaderboard(integer) to authenticated;

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables    in schema public to service_role;

grant all privileges on all sequences in schema public to service_role;

grant execute on all functions in schema public to service_role;

alter default privileges in schema public grant all on tables    to service_role;

alter default privileges in schema public grant all on sequences to service_role;

alter default privileges in schema public grant execute on functions to service_role;

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant execute on all functions in schema public to authenticated;

grant select on public.groups to anon;

grant select on public.site_content to anon;

alter default privileges in schema public grant all on tables to authenticated;

alter default privileges in schema public grant usage, select on sequences to authenticated;

update public.settings
   set value = 'الصف الأول الثانوي - العلوم المتكاملة|الصف الثاني الثانوي - الفيزياء|الصف الثالث الثانوي - الفيزياء'
 where key = 'stages'
   and (value is null or value = '' or value like '%بكالوريا%');

update public.profiles
   set role = 'teacher'
 where lower(email) = lower('blasi336@gmail.com');


-- التحقق النهائي: tables=15 views=3 functions>=25 teachers=1
select
  (select count(*) from information_schema.tables
     where table_schema='public' and table_type='BASE TABLE')  as tables,
  (select count(*) from information_schema.views
     where table_schema='public')                              as views,
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public')                                 as functions,
  (select count(*) from public.profiles where role='teacher')  as teachers,
  (select count(*) from public.profiles)                       as profiles_total;
