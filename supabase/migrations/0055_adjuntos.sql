-- Paso 339: archivos en el gestor de planes.
--   adjuntos         lo que subes desde la web (a un plan o a un mensaje) y lo que deja una sesión para mostrarte.
--   adjuntos_estado  el servidor avisa que sabe recibirlos: sin eso la web no ofrece adjuntar.
--   bucket adjuntos  los archivos: <owner>/subidos/<id>/<nombre> y <owner>/sesion/<id>/<nombre>.
-- Solo el dueño del servidor y nunca una IA conectada. Lo «subido» llega a sesiones con acceso completo, así que solo
-- se crea desde la web (entro_por_la_web, SQL 0054), y nadie lo puede cambiar después. (Se puede pegar dos veces.)

create table if not exists public.adjuntos (
  id       uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  origen   text not null check (origen in ('subido', 'sesion')),
  plan     uuid,
  sesion   text not null default '' check (length(sesion) <= 80),
  nombre   text not null check (length(nombre) between 1 and 120 and nombre !~ '[/\\[:cntrl:]]' and nombre not in ('.', '..')),
  tipo     text not null default '' check (length(tipo) <= 100),
  tamano   bigint not null check (tamano between 0 and 20971520),
  creado   timestamptz not null default now()
);
create index if not exists adjuntos_plan on public.adjuntos (owner_id, plan);
create index if not exists adjuntos_sesion on public.adjuntos (owner_id, sesion);

create table if not exists public.adjuntos_estado (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  visto    timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['adjuntos', 'adjuntos_estado'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_dueno', t);
    execute format('create policy %I on public.%I for all to authenticated
      using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> ''client_id'', '''') = '''')
      with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> ''client_id'', '''') = '''')', t || '_dueno', t);
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    execute format('revoke all on public.%I from public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke update on public.adjuntos from authenticated;
drop policy if exists adjuntos_subido_solo_web on public.adjuntos;
create policy adjuntos_subido_solo_web on public.adjuntos as restrictive for insert to authenticated
  with check (origen = 'sesion' or (select public.entro_por_la_web()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('adjuntos', 'adjuntos', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- Sin política de «update»: un archivo no se puede pisar.
drop policy if exists adjuntos_ver on storage.objects;
create policy adjuntos_ver on storage.objects for select to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_dueno_del_servidor())
    and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');
drop policy if exists adjuntos_borrar on storage.objects;
create policy adjuntos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_dueno_del_servidor())
    and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');
drop policy if exists adjuntos_subir on storage.objects;
create policy adjuntos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_dueno_del_servidor())
    and coalesce((select public.historial_claims()) ->> 'client_id', '') = ''
    and ((storage.foldername(name))[2] = 'sesion' or ((storage.foldername(name))[2] = 'subidos' and (select public.entro_por_la_web()))));

notify pgrst, 'reload schema';
