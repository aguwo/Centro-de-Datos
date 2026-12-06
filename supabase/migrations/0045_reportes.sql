-- Paso 215: reportar un problema (o una idea) desde la web. Plan de la web, tarea 0b.3.
--
--   reportes   lo que cada cuenta reporta: qué pasó, qué esperaba, qué tan grave, una captura opcional y lo que la
--              web agrega sola (versión, apartado, navegador, pantalla, últimos errores técnicos; nunca tus datos).
--              Cada cuenta escribe y ve SOLO los suyos. La cuenta dueña del servidor (es_dueno_del_servidor(), SQL 0033)
--              los ve todos y es la única que cambia su estado, la versión que lo arregla y la respuesta.
--              No van a GitHub: el repo es público.
--   Tope: 10 reportes al día por cuenta (lo exige la base, no la web).
--   Cajón «reportes» de Storage: privado, solo imágenes de hasta 5 MB, cada cuenta en su carpeta (<su id>/...).
--   Los avisos «Arreglado en vX» que ya viste se guardan en preferencias, clave «reportes»: { "avisados": [ids] }.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.reportes (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creado        timestamptz not null default now(),
  clase         text not null default 'error' check (clase in ('error', 'idea')),
  que_paso      text not null check (length(btrim(que_paso)) between 1 and 4000),
  que_esperabas text not null default '' check (length(que_esperabas) <= 4000),
  gravedad      text check (gravedad in ('molesta', 'no_me_deja')),
  contexto      jsonb not null default '{}' check (jsonb_typeof(contexto) = 'object' and pg_column_size(contexto) <= 8000),
  captura       text check (captura ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpe?g|webp)$'),
  estado        text not null default 'nuevo' check (estado in ('nuevo', 'visto', 'en_arreglo', 'arreglado', 'no_se_arregla')),
  arreglado_en  text check (arreglado_en ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  respuesta     text not null default '' check (length(respuesta) <= 2000),
  actualizado   timestamptz not null default now(),
  -- La captura solo puede estar en la carpeta de quien reporta; una idea no tiene gravedad.
  constraint reportes_captura_propia check (captura is null or split_part(captura, '/', 1) = owner_id::text),
  constraint reportes_idea_sin_gravedad check (clase = 'error' or gravedad is null)
);
create index if not exists reportes_owner_creado on public.reportes (owner_id, creado desc);
alter table public.reportes enable row level security;

drop policy if exists reportes_leer on public.reportes;
create policy reportes_leer on public.reportes for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.es_dueno_del_servidor()));
drop policy if exists reportes_escribir on public.reportes;
create policy reportes_escribir on public.reportes for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists reportes_cambiar on public.reportes;
create policy reportes_cambiar on public.reportes for update to authenticated
  using ((select public.es_dueno_del_servidor())) with check ((select public.es_dueno_del_servidor()));
drop policy if exists reportes_borrar on public.reportes;
create policy reportes_borrar on public.reportes for delete to authenticated
  using ((select public.es_dueno_del_servidor()));

-- Por columnas: al reportar solo se escribe lo tuyo (el estado nace «nuevo»); al revisar, solo el estado,
-- la versión que lo arregla y la respuesta (nadie cambia lo que otra persona escribió).
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.reportes from anon; end if;
end $$;
revoke all on public.reportes from authenticated;
grant select, delete on public.reportes to authenticated;
grant insert (clase, que_paso, que_esperabas, gravedad, contexto, captura) on public.reportes to authenticated;
grant update (estado, arreglado_en, respuesta) on public.reportes to authenticated;

-- El tope de 10 al día y la hora del último cambio.
create or replace function public.reportes_antes() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.reportes where owner_id = new.owner_id and creado > now() - interval '1 day') >= 10 then
      raise exception 'Llegaste al tope de 10 reportes al día. Mañana puedes mandar más.' using errcode = 'P0001';
    end if;
  else
    new.actualizado := now();
    if new.estado <> 'arreglado' then new.arreglado_en := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists reportes_antes on public.reportes;
create trigger reportes_antes before insert or update on public.reportes
  for each row execute function public.reportes_antes();

-- El cajón de las capturas: privado (sin enlace público), solo imágenes, hasta 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reportes', 'reportes', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists reportes_capturas_subir on storage.objects;
create policy reportes_capturas_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'reportes' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists reportes_capturas_ver on storage.objects;
create policy reportes_capturas_ver on storage.objects for select to authenticated
  using (bucket_id = 'reportes' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_dueno_del_servidor())));
-- Borrar: la tuya (si el reporte no se pudo guardar, la web la quita) o, la dueña, cualquiera.
drop policy if exists reportes_capturas_borrar on storage.objects;
create policy reportes_capturas_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'reportes' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_dueno_del_servidor())));
