-- Imita lo mínimo de Supabase para probar las migraciones en un Postgres local.
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, created_at timestamptz not null default now(), email text);
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;  -- Supabase lo trae; el 0049 le quita permisos
  end if;
end $$;
grant usage on schema public, auth to authenticated;

-- Storage (paso 141): el cajón y sus archivos, con la misma función de carpetas que Supabase.
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
  name text, owner uuid default auth.uid());
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema storage to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;

-- pg_cron y Vault (lo justo para el SQL 0032, que saca la tarea programada y la clave de EV@).
-- El SQL 0019 (que las creaba) no se prueba aquí: necesita esas extensiones de verdad.
create schema if not exists cron;
create table if not exists cron.job (jobid bigint generated always as identity primary key, jobname text);
create or replace function cron.unschedule(nombre text) returns boolean language sql as
  $$ delete from cron.job where jobname = nombre returning true $$;
create schema if not exists vault;
create table if not exists vault.secrets (id uuid primary key default gen_random_uuid(), name text, secret text);
