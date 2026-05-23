-- تنظيف الجداول القديمة الزائدة إن وجدت
DROP TABLE IF EXISTS public.admin_sessions CASCADE;
DROP TABLE IF EXISTS public.admin_profiles CASCADE;

-- تنظيف الدوال القديمة إن وجدت
DROP FUNCTION IF EXISTS public.is_valid_admin_session(text);
DROP FUNCTION IF EXISTS public.admin_logout(text);
DROP FUNCTION IF EXISTS public.admin_login(text, text);
DROP FUNCTION IF EXISTS public.admin_students_list(text);
DROP FUNCTION IF EXISTS public.admin_students_update(text, uuid, text, text, text);
DROP FUNCTION IF EXISTS public.admin_students_delete(text, uuid);
DROP FUNCTION IF EXISTS public.admin_check(text, text);
DROP FUNCTION IF EXISTS public.admin_students_list(text, text);
DROP FUNCTION IF EXISTS public.admin_students_update(text, text, uuid, text, text, text);
DROP FUNCTION IF EXISTS public.admin_students_delete(text, text, uuid);
DROP FUNCTION IF EXISTS public.admin_credentials_update(text, text, text, text);

-- جدول بيانات الطلاب
create table if not exists public.students (
    id uuid primary key default gen_random_uuid(),
    student_name text not null,
    study_year text not null,
    parent_phone text not null,
    created_at timestamptz not null default now()
);

-- جدول المسؤولين فقط بدون تشفير كلمة المرور
create table if not exists public.admin_users (
    id uuid primary key default gen_random_uuid(),
    username text not null unique,
    password text not null,
    full_name text,
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

-- في حال كان الجدول القديم يحتوي password_hash يتم حذفه واستبداله بحقل password
alter table public.admin_users
    add column if not exists password text;

update public.admin_users
set password = '123456'
where username = 'admin'
  and (password is null or password = '');

alter table public.admin_users
    alter column password set not null;

alter table public.admin_users
    drop column if exists password_hash;

-- تفعيل الحماية
alter table public.students enable row level security;
alter table public.admin_users enable row level security;

-- حذف السياسات القديمة
DROP POLICY IF EXISTS students_insert_public ON public.students;
DROP POLICY IF EXISTS students_public_insert ON public.students;
DROP POLICY IF EXISTS students_admin_select ON public.students;
DROP POLICY IF EXISTS students_admin_update ON public.students;
DROP POLICY IF EXISTS students_admin_delete ON public.students;
DROP POLICY IF EXISTS "Allow public student insert" ON public.students;
DROP POLICY IF EXISTS "Allow anon select students" ON public.students;
DROP POLICY IF EXISTS "Allow anon update students" ON public.students;
DROP POLICY IF EXISTS "Allow anon delete students" ON public.students;
DROP POLICY IF EXISTS admin_users_no_public_access ON public.admin_users;

-- السماح للطلاب بإضافة بياناتهم فقط
create policy students_insert_public
on public.students
for insert
TO anon
with check (true);

-- إضافة مسؤول جاهز بدون تشفير كلمة المرور
insert into public.admin_users (username, password, full_name, is_active)
values ('admin', '123456', 'مدير النظام', true)
on conflict (username) do update
set password = excluded.password,
    full_name = excluded.full_name,
    is_active = true;

-- دالة داخلية للتحقق من المسؤول بدون تشفير
create or replace function public.admin_check(p_username text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
    return exists (
        select 1
        from public.admin_users
        where lower(username) = lower(trim(p_username))
          and is_active = true
          and password = p_password
    );
end;
$$;

-- تسجيل دخول المسؤول
create or replace function public.admin_login(p_username text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
    return public.admin_check(p_username, p_password);
end;
$$;

-- عرض الطلاب للمسؤول
create or replace function public.admin_students_list(p_username text, p_password text)
returns table (
    id uuid,
    student_name text,
    study_year text,
    parent_phone text,
    created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
    if public.admin_check(p_username, p_password) is not true then
        raise exception 'غير مصرح';
    end if;

    return query
    select s.id, s.student_name, s.study_year, s.parent_phone, s.created_at
    from public.students s
    order by s.created_at desc;
end;
$$;

-- تعديل بيانات طالب للمسؤول
create or replace function public.admin_students_update(
    p_username text,
    p_password text,
    p_student_id uuid,
    p_student_name text,
    p_study_year text,
    p_parent_phone text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if public.admin_check(p_username, p_password) is not true then
        raise exception 'غير مصرح';
    end if;

    update public.students
    set student_name = trim(p_student_name),
        study_year = trim(p_study_year),
        parent_phone = trim(p_parent_phone)
    where id = p_student_id;
end;
$$;

-- حذف طالب للمسؤول
create or replace function public.admin_students_delete(
    p_username text,
    p_password text,
    p_student_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if public.admin_check(p_username, p_password) is not true then
        raise exception 'غير مصرح';
    end if;

    delete from public.students
    where id = p_student_id;
end;
$$;


-- تغيير اسم المستخدم وكلمة المرور من لوحة التحكم
create or replace function public.admin_credentials_update(
    p_current_username text,
    p_current_password text,
    p_new_username text,
    p_new_password text
)
returns table (
    username text,
    full_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
    v_new_username text;
begin
    v_new_username := trim(p_new_username);

    if public.admin_check(p_current_username, p_current_password) is not true then
        raise exception 'غير مصرح';
    end if;

    if v_new_username is null or length(v_new_username) < 3 then
        raise exception 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل';
    end if;

    if p_new_password is null or length(p_new_password) < 4 then
        raise exception 'كلمة المرور يجب أن تكون 4 أحرف على الأقل';
    end if;

    if exists (
        select 1
        from public.admin_users
        where lower(username) = lower(v_new_username)
          and lower(username) <> lower(trim(p_current_username))
    ) then
        raise exception 'اسم المستخدم موجود مسبقًا';
    end if;

    return query
    update public.admin_users
    set username = v_new_username,
        password = p_new_password
    where lower(username) = lower(trim(p_current_username))
      and password = p_current_password
      and is_active = true
    returning admin_users.username, admin_users.full_name;
end;
$$;

grant execute on function public.admin_check(text, text) to anon, authenticated;
grant execute on function public.admin_login(text, text) to anon, authenticated;
grant execute on function public.admin_students_list(text, text) to anon, authenticated;
grant execute on function public.admin_students_update(text, text, uuid, text, text, text) to anon, authenticated;
grant execute on function public.admin_students_delete(text, text, uuid) to anon, authenticated;
grant execute on function public.admin_credentials_update(text, text, text, text) to anon, authenticated;
