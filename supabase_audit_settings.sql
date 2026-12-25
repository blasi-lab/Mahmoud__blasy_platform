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
  ('stages', 'أولى ثانوي - العلوم المتكاملة|تانية بكالوريا - الفيزياء|تالتة بكالوريا - الفيزياء'),
  ('currency', 'ج.م'),
  ('brand', 'د محمود بلاسي'),
  ('tagline', 'الفيزياء أسهل مما تتخيل')
on conflict (key) do nothing;

alter table public.settings enable row level security;
grant select, insert, update, delete on public.settings to authenticated;

drop policy if exists "staff reads settings" on public.settings;
create policy "staff reads settings" on public.settings for select to authenticated using (public.is_staff());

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
