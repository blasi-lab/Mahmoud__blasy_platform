-- ============================================================
-- د محمود بلاسي - حضور وانصراف السكرتارية + البونص الشهري
-- شغّل الملف ده بعد supabase_permissions.sql.
-- ============================================================

-- 1) مين اللي سجّل الطالب في المجموعة (عشان نحسب شغل السكرتارية من الداتا نفسها)
alter table public.enrollments add column if not exists registered_by uuid references public.profiles(id);

-- 2) سجل الحضور والانصراف
create table if not exists public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  note text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, work_date)
);
create index if not exists staff_shifts_date_idx on public.staff_shifts (work_date desc);
alter table public.staff_shifts enable row level security;
grant select, insert, update, delete on public.staff_shifts to authenticated;

drop policy if exists "staff manages own shift" on public.staff_shifts;
create policy "staff manages own shift" on public.staff_shifts
  for all to authenticated
  using (profile_id = auth.uid() and public.is_staff())
  with check (profile_id = auth.uid() and public.is_staff());

drop policy if exists "teacher reads all shifts" on public.staff_shifts;
create policy "teacher reads all shifts" on public.staff_shifts
  for select to authenticated using (public.is_teacher());

drop policy if exists "teacher manages all shifts" on public.staff_shifts;
create policy "teacher manages all shifts" on public.staff_shifts
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- 3) تارجت وبونص كل سكرتير في الشهر (المدرس بيحدده)
create table if not exists public.staff_targets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  month text not null,
  target_students integer not null default 0,
  target_payments numeric(10,2) not null default 0,
  target_sessions integer not null default 0,
  bonus_amount numeric(10,2) not null default 0,
  override_students integer,
  override_payments numeric(10,2),
  override_sessions integer,
  override_bonus numeric(10,2),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, month)
);
alter table public.staff_targets enable row level security;
grant select, insert, update, delete on public.staff_targets to authenticated;

drop policy if exists "secretary reads own target" on public.staff_targets;
create policy "secretary reads own target" on public.staff_targets
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "teacher manages targets" on public.staff_targets;
create policy "teacher manages targets" on public.staff_targets
  for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- 4) أرقام الشهر لكل سكرتير، محسوبة من الداتا نفسها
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
grant execute on function public.staff_month_stats(text) to authenticated;

-- 5) تأكيد
select column_name from information_schema.columns where table_name = 'staff_shifts' order by ordinal_position;
