-- Paso 312: las imágenes y las letras de los bloques programados, guardadas aquí y nunca cargadas desde otro sitio.
--
--   bloque_archivos   hasta 12 por bloque, 1 MB cada uno, 5 MB por bloque y 60 MB por cuenta. Solo PNG, JPG, WebP y WOFF2,
--                     reconocidos por su contenido. Un archivo no se cambia: otro distinto lleva otro nombre.
--
-- Los ve quien puede ver el bloque: su dueño, todos; a quien se le comparte, solo los que nombra una versión que esa persona
-- puede ver (igual que el código en el 0051: uno viejo pudo ser privado). Una IA conectada los agrega, pero no los quita.
-- Va en una tabla y no en Storage para que siga la misma seguridad del bloque y entre en el respaldo diario.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.bloque_archivos (
  bloque_id uuid not null references public.bloques (id) on delete cascade,
  nombre    text not null check (nombre ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  tipo      text not null check (tipo in ('image/png', 'image/jpeg', 'image/webp', 'font/woff2')),
  peso      integer not null check (peso between 1 and 1000000),
  datos     bytea not null check (octet_length(datos) = peso),
  creado    timestamptz not null default now(),
  primary key (bloque_id, nombre)
);
alter table public.bloque_archivos enable row level security;

-- ¿Puedo ver este archivo? Las versiones ya vienen filtradas por su propia seguridad (0051), por eso no es security definer.
-- Una imagen se nombra «archivo:foto» o entre comillas; una letra va suelta en el CSS (font-family: titular).
create or replace function public.veo_archivo_de_bloque(p_bloque uuid, p_nombre text, p_tipo text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.bloques b where b.id = p_bloque and (b.owner_id = (select auth.uid())
    or exists (select 1 from public.bloque_versiones v where v.bloque_id = b.id and (v.codigo ~ ('(archivo:' || p_nombre || '($|[^a-z0-9-])|["''`]' || p_nombre || '["''`])')
      or (p_tipo like 'font/%' and v.codigo ~ ('(^|[^a-z0-9-])' || p_nombre || '($|[^a-z0-9-])'))))));
$$;
drop policy if exists bloque_archivos_leer on public.bloque_archivos;
create policy bloque_archivos_leer on public.bloque_archivos for select to authenticated
  using (public.veo_archivo_de_bloque(bloque_id, nombre, tipo));

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.bloque_archivos from anon; end if;
  revoke all on public.bloque_archivos from public, authenticated;
  grant select on public.bloque_archivos to authenticated;
end $$;

-- Guardar uno. Los datos llegan en base64; el tipo sale de sus primeros bytes, no de lo que diga quien lo manda.
create or replace function public.guardar_archivo_de_bloque(p_bloque uuid, p_nombre text, p_datos text)
returns table (nombre text, tipo text, peso integer) language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare yo uuid := auth.uid(); b bytea; que text;
begin
  if yo is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if p_nombre is null or p_nombre !~ '^[a-z0-9][a-z0-9-]{1,39}$' then
    raise exception 'El nombre lleva de 2 a 40 letras minúsculas sin tilde, números o guiones' using errcode = '22023'; end if;
  if p_datos is null or length(p_datos) > 1400000 then raise exception 'El archivo pesa más de 1 MB' using errcode = '22023'; end if;
  begin b := decode(p_datos, 'base64'); exception when others then raise exception 'Los datos no son base64' using errcode = '22023'; end;
  if octet_length(b) > 1000000 then raise exception 'El archivo pesa más de 1 MB' using errcode = '22023'; end if;
  que := case when substring(b from 1 for 8) = '\x89504e470d0a1a0a'::bytea then 'image/png'
    when substring(b from 1 for 3) = '\xffd8ff'::bytea then 'image/jpeg'
    when substring(b from 1 for 4) = '\x52494646'::bytea and substring(b from 9 for 4) = '\x57454250'::bytea then 'image/webp'
    when substring(b from 1 for 4) = '\x774f4632'::bytea then 'font/woff2' end;
  if que is null then raise exception 'Sirven imágenes PNG, JPG o WebP y letras WOFF2' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('bloques:' || yo::text));
  if not exists (select 1 from public.bloques x where x.id = p_bloque and x.owner_id = yo and not x.archivado) then
    raise exception 'No existe ese bloque o no es tuyo' using errcode = 'P0002'; end if;
  if exists (select 1 from public.bloque_archivos a where a.bloque_id = p_bloque and a.nombre = p_nombre) then
    raise exception 'Ese bloque ya tiene un archivo con ese nombre: usa otro' using errcode = '23505'; end if;
  if (select count(*) >= 12 or coalesce(sum(a.peso), 0) + octet_length(b) > 5000000 from public.bloque_archivos a where a.bloque_id = p_bloque) then
    raise exception 'Un bloque guarda hasta 12 archivos y 5 MB en total' using errcode = '54000'; end if;
  if (select coalesce(sum(a.peso), 0) + octet_length(b) > 60000000 from public.bloque_archivos a join public.bloques x on x.id = a.bloque_id where x.owner_id = yo) then
    raise exception 'Tus bloques ya guardan 60 MB de archivos' using errcode = '54000'; end if;
  insert into public.bloque_archivos (bloque_id, nombre, tipo, peso, datos) values (p_bloque, p_nombre, que, octet_length(b), b);
  update public.bloques x set actualizado = now() where x.id = p_bloque; -- así la web abierta se entera
  return query select p_nombre, que, octet_length(b);
end $$;

-- Leer uno, en base64 (sin security definer: manda la seguridad de la tabla).
create or replace function public.leer_archivo_de_bloque(p_bloque uuid, p_nombre text) returns text
language sql stable set search_path = '' as $$
  select translate(encode(a.datos, 'base64'), E'\n', '') from public.bloque_archivos a where a.bloque_id = p_bloque and a.nombre = p_nombre;
$$;

-- Quitarlo es borrar de verdad: solo la persona, en la web.
create or replace function public.quitar_archivo_de_bloque(p_bloque uuid, p_nombre text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.pide_una_ia() then raise exception 'Un archivo de un bloque se quita en la web' using errcode = '42501'; end if;
  delete from public.bloque_archivos a using public.bloques b where b.id = a.bloque_id and b.owner_id = auth.uid() and a.bloque_id = p_bloque and a.nombre = p_nombre;
  if not found then raise exception 'No existe ese archivo o no es tuyo' using errcode = 'P0002'; end if;
  update public.bloques x set actualizado = now() where x.id = p_bloque;
end $$;

do $$ declare f text; begin
  foreach f in array array['veo_archivo_de_bloque(uuid, text, text)', 'guardar_archivo_de_bloque(uuid, text, text)', 'leer_archivo_de_bloque(uuid, text)', 'quitar_archivo_de_bloque(uuid, text)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    if exists (select from pg_roles where rolname = 'anon') then execute 'revoke all on function public.' || f || ' from anon'; end if;
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

notify pgrst, 'reload schema';
