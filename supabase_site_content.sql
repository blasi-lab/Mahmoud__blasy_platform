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
create policy "site content public read" on public.site_content for select using (true);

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
create policy "site images public read" on storage.objects for select using (bucket_id = 'site');

drop policy if exists "teacher uploads site images" on storage.objects;
create policy "teacher uploads site images" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.is_teacher());

drop policy if exists "teacher updates site images" on storage.objects;
create policy "teacher updates site images" on storage.objects for update to authenticated
  using (bucket_id = 'site' and public.is_teacher());

drop policy if exists "teacher deletes site images" on storage.objects;
create policy "teacher deletes site images" on storage.objects for delete to authenticated
  using (bucket_id = 'site' and public.is_teacher());

select (select count(*) from public.site_content) as keys, (select count(*) from storage.buckets where id='site') as bucket;
