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

grant execute on function public.create_staff(text, text, text, text) to authenticated;
grant execute on function public.reset_user_password(text, text) to authenticated;
select 'ok' as result;
