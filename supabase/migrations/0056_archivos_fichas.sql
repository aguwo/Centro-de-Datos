-- Paso 354: la ficha de cada archivo del centro, para que las IA conectadas sepan que existe.
-- Los archivos y lo que dicen adentro viven en el servidor de la casa y nunca pasan por aquí: solo el nombre, la carpeta,
-- el tipo, el tamaño y la fecha. Las escribe el servicio de archivos con la sesión de la persona, y una IA solo las lee.
-- nodo_id va sin llave foránea: si una carpeta se borra para siempre, el archivo sigue en el disco. (Se puede pegar dos veces.)

create table if not exists public.archivos_fichas (
  id       uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nodo_id  uuid not null,
  nombre   text not null check (length(nombre) between 1 and 240),
  tipo     text not null default '' check (length(tipo) <= 100),
  tamano   bigint not null check (tamano >= 0),
  subido   timestamptz not null
);
create index if not exists archivos_fichas_nodo on public.archivos_fichas (owner_id, nodo_id);

alter table public.archivos_fichas enable row level security;
drop policy if exists archivos_fichas_ver on public.archivos_fichas;
create policy archivos_fichas_ver on public.archivos_fichas for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists archivos_fichas_crear on public.archivos_fichas;
create policy archivos_fichas_crear on public.archivos_fichas for insert to authenticated
  with check (owner_id = (select auth.uid()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');
drop policy if exists archivos_fichas_cambiar on public.archivos_fichas;
create policy archivos_fichas_cambiar on public.archivos_fichas for update to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  with check (owner_id = (select auth.uid()));
drop policy if exists archivos_fichas_borrar on public.archivos_fichas;
create policy archivos_fichas_borrar on public.archivos_fichas for delete to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.archivos_fichas from anon; end if;
end $$;
revoke all on public.archivos_fichas from public;
grant select, insert, update, delete on public.archivos_fichas to authenticated;

notify pgrst, 'reload schema';
