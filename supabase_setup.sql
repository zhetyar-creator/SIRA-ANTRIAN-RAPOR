-- SIRA: jalankan seluruh SQL ini di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.school_classes (
 id uuid primary key default gen_random_uuid(),
 level text not null,
 class_name text not null,
 sort_order int not null,
 unique(level,class_name)
);
insert into public.school_classes(level,class_name,sort_order) values
 ('PG','PG',1),('Kindergarten','K1',2),('Kindergarten','K2',3),
 ('Primary','P1',4),('Primary','P2',5),('Primary','P3',6),('Primary','P4',7),('Primary','P5',8),('Primary','P6',9),
 ('SMP','7',10),('SMP','8',11),('SMP','9',12),('SMA','10',13),('SMA','11',14),('SMA','12',15)
on conflict(level,class_name) do nothing;

create table if not exists public.staff_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null,
 role text not null check(role in ('admin','teacher')),
 class_id uuid references public.school_classes(id),
 constraint teacher_must_have_class check (role <> 'teacher' or class_id is not null)
);
create table if not exists public.queue_entries (
 id uuid primary key default gen_random_uuid(),
 queue_number text not null unique,
 student_name text not null,
 parent_name text not null,
 class_id uuid not null references public.school_classes(id),
 status text not null default 'waiting' check(status in ('waiting','called','served','skipped')),
 created_at timestamptz not null default now()
);
create sequence if not exists public.global_queue_seq start 1;

create or replace function public.register_queue(p_student_name text,p_parent_name text,p_class_id uuid)
returns table(queue_number text,class_label text)
language plpgsql security definer set search_path=public
as $$
declare n text; c record;
begin
 if length(trim(coalesce(p_student_name,'')))=0 or length(trim(coalesce(p_parent_name,'')))=0 then
   raise exception 'Nama siswa dan orang tua wajib diisi';
 end if;
 select * into c from public.school_classes where id=p_class_id;
 if not found then raise exception 'Kelas tidak valid'; end if;
 n := 'A'||lpad(nextval('public.global_queue_seq')::text,3,'0');
 insert into public.queue_entries(queue_number,student_name,parent_name,class_id)
 values(n,trim(p_student_name),trim(p_parent_name),p_class_id);
 return query select n,(c.level||' '||c.class_name);
end $$;
grant execute on function public.register_queue(text,text,uuid) to anon, authenticated;

alter table public.school_classes enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.queue_entries enable row level security;

create policy "classes readable by everyone" on public.school_classes for select using (true);
create policy "staff read own profile" on public.staff_profiles for select to authenticated using (user_id=auth.uid());
create policy "staff read assigned queue" on public.queue_entries for select to authenticated
 using (exists(select 1 from public.staff_profiles p where p.user_id=auth.uid()
   and (p.role='admin' or p.class_id=queue_entries.class_id)));
create policy "staff update assigned queue" on public.queue_entries for update to authenticated
 using (exists(select 1 from public.staff_profiles p where p.user_id=auth.uid()
   and (p.role='admin' or p.class_id=queue_entries.class_id)))
 with check (exists(select 1 from public.staff_profiles p where p.user_id=auth.uid()
   and (p.role='admin' or p.class_id=queue_entries.class_id)));

-- Aktifkan Realtime untuk pembaruan langsung lintas perangkat.
alter publication supabase_realtime add table public.queue_entries;
