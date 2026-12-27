-- الجزء ١ من ٤ — الجداول والواجهات والفهارس
-- منصة د محمود بلاسي — مشروع iuxyxgvuhxurdgpididu
-- شغّل الأجزاء بالترتيب ١ ثم ٢ ثم ٣ ثم ٤. كل جزء آمن لو شغّلته أكتر من مرة.

-- تأكيد إننا على مشروع Supabase فعلًا
do $$
begin
  if to_regclass('auth.users') is null then
    raise exception 'المشروع ده مش مشروع Supabase. افتح SQL Editor جوه المشروع الصح.';
  end if;
end $$;

create extension if not exists pgcrypto;

create extension if not exists pgcrypto;

create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,name text not null default '',phone text,email text unique,role text not null default 'student' check(role in ('teacher','student','secretary')),created_at timestamptz not null default now());

create table if not exists public.groups(id uuid primary key default gen_random_uuid(),name text not null,grade text,price numeric(10,2) not null default 0 check(price>=0),schedule text,teacher_id uuid not null references public.profiles(id),created_at timestamptz not null default now());

create table if not exists public.enrollments(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,group_id uuid not null references public.groups(id) on delete cascade,created_at timestamptz not null default now(),unique(student_id,group_id));

create table if not exists public.sessions(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.groups(id) on delete cascade,date date not null,topic text,created_at timestamptz not null default now());

create table if not exists public.attendance(id uuid primary key default gen_random_uuid(),session_id uuid not null references public.sessions(id) on delete cascade,student_id uuid not null references public.profiles(id) on delete cascade,status text not null check(status in ('present','absent','late')),marked_by uuid references public.profiles(id),created_at timestamptz not null default now(),unique(session_id,student_id));

create table if not exists public.materials(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.groups(id) on delete cascade,title text not null,file_url text not null,visible_to_students boolean not null default false,uploaded_by uuid references public.profiles(id),created_at timestamptz not null default now());

create table if not exists public.payments(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id),group_id uuid not null references public.groups(id),amount numeric(10,2) not null check(amount>0),paid_at date not null default current_date,recorded_by uuid references public.profiles(id),created_at timestamptz not null default now());

create table if not exists public.grades(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,group_id uuid not null references public.groups(id) on delete cascade,title text not null,score numeric(8,2) not null check(score>=0),total numeric(8,2) not null check(total>0 and score<=total),created_by uuid references public.profiles(id),created_at timestamptz not null default now());

create table if not exists public.student_points(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id) on delete cascade,xp integer not null check(xp>0),reason text not null,awarded_by uuid references public.profiles(id),created_at timestamptz not null default now());

create table if not exists public.parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  relation text,
  created_at timestamptz not null default now(),
  unique (parent_id, student_id)
);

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

create table if not exists public.settings (
  key text primary key,
  value text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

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

create table if not exists public.site_content (
  key text primary key,
  value text,
  kind text not null default 'text',
  label text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

alter table public.groups enable row level security;

alter table public.enrollments enable row level security;

alter table public.sessions enable row level security;

alter table public.attendance enable row level security;

alter table public.materials enable row level security;

alter table public.payments enable row level security;

alter table public.grades enable row level security;

alter table public.student_points enable row level security;

alter table public.payments add column if not exists status text not null default 'paid';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_status_check') then
    alter table public.payments add constraint payments_status_check check (status in ('paid', 'unpaid'));
  end if;
end $$;

alter table public.payments alter column paid_at drop not null;

alter table public.profiles     add column if not exists is_demo boolean not null default false;

alter table public.groups       add column if not exists is_demo boolean not null default false;

alter table public.enrollments  add column if not exists is_demo boolean not null default false;

alter table public.sessions     add column if not exists is_demo boolean not null default false;

alter table public.attendance   add column if not exists is_demo boolean not null default false;

alter table public.grades       add column if not exists is_demo boolean not null default false;

alter table public.payments     add column if not exists is_demo boolean not null default false;

alter table public.groups add column if not exists capacity int;

alter table public.groups drop constraint if exists groups_capacity_check;

alter table public.groups add constraint groups_capacity_check check (capacity is null or capacity > 0);

do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('teacher', 'student', 'secretary', 'parent'));

alter table public.parent_students enable row level security;

alter table public.enrollments add column if not exists registered_by uuid references public.profiles(id);

alter table public.staff_shifts enable row level security;

alter table public.staff_targets enable row level security;

alter table public.settings enable row level security;

alter table public.audit_log enable row level security;

alter table public.site_content enable row level security;

alter table public.profiles add column if not exists qr_code text;

alter table public.profiles alter column qr_code set default ('STU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)));

alter table public.profiles alter column qr_code set not null;

alter table public.sessions add column if not exists start_time time;

create index if not exists parent_students_parent_idx on public.parent_students (parent_id);

create index if not exists parent_students_student_idx on public.parent_students (student_id);

create index if not exists staff_shifts_date_idx on public.staff_shifts (work_date desc);

create index if not exists audit_log_time_idx on public.audit_log (changed_at desc);

create unique index if not exists profiles_qr_code_key on public.profiles (qr_code);

drop view if exists public.student_leaderboard cascade;

create view public.student_leaderboard as select p.id student_id,p.name,coalesce(sum(sp.xp),0)::integer xp,rank() over(order by coalesce(sum(sp.xp),0) desc)::integer rank from public.profiles p left join public.student_points sp on sp.student_id=p.id where p.role='student' group by p.id,p.name;

drop view if exists public.student_balances cascade;

create view public.student_balances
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

drop view if exists public.group_stats cascade;

create view public.group_stats
with (security_invoker = true) as
select g.id as group_id,
       g.capacity,
       (select count(*) from public.enrollments e where e.group_id = g.id) as students,
       (select max(s.date) from public.sessions s where s.group_id = g.id) as last_session
  from public.groups g;

insert into storage.buckets (id, name, public) values ('site','site',true) on conflict (id) do nothing;

update public.profiles set qr_code = 'STU-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)) where qr_code is null;


-- تحقق سريع: المفروض 15 جدول و3 واجهات
select
  (select count(*) from information_schema.tables
     where table_schema='public' and table_type='BASE TABLE') as tables,
  (select count(*) from information_schema.views where table_schema='public') as views;
