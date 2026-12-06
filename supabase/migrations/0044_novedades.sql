-- Paso 212: las novedades de la web («Qué hay de nuevo»). Plan de la web, tarea 0b.2.
--
--   novedades   lo que trae cada versión, contado para quien usa la web (no el CHANGELOG técnico).
--               La leen todas las cuentas (solo las publicadas); la escribe solo la cuenta dueña del servidor
--               (es_dueno_del_servidor(), SQL 0033), que también ve sus borradores.
--   Lo que ya viste lo guarda cada cuenta en la tabla preferencias (paso 53), clave «novedades»: { "vista": "0.12.8" }.
--   No hace falta tabla nueva para eso.
--
-- importancia: «destacada» abre una ventana al entrar la primera vez que tienes esa versión; «normal» solo
-- queda en Ajustes → Novedades.
-- foto: un archivo de la propia web (ej. «novedades/v0-12-8.png», dentro de docs/), nunca una dirección de afuera:
-- una imagen de otro sitio le avisaría a ese sitio cada vez que alguien abre la web.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.novedades (
  version     text primary key check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  fecha       date not null default current_date,
  titulo      text not null check (length(btrim(titulo)) between 1 and 120),
  texto       text not null default '' check (length(texto) <= 4000),
  foto        text check (foto ~ '^[a-z0-9][a-z0-9/_.-]*\.(png|jpe?g|webp)$' and foto !~ '\.\.' and length(foto) <= 200),
  importancia text not null default 'normal' check (importancia in ('normal', 'destacada')),
  publicada   boolean not null default false,
  creado      timestamptz not null default now()
);
alter table public.novedades enable row level security;

drop policy if exists novedades_leer on public.novedades;
create policy novedades_leer on public.novedades for select to authenticated
  using (publicada or (select public.es_dueno_del_servidor()));
drop policy if exists novedades_escribir on public.novedades;
create policy novedades_escribir on public.novedades for insert to authenticated
  with check ((select public.es_dueno_del_servidor()));
drop policy if exists novedades_cambiar on public.novedades;
create policy novedades_cambiar on public.novedades for update to authenticated
  using ((select public.es_dueno_del_servidor())) with check ((select public.es_dueno_del_servidor()));
drop policy if exists novedades_borrar on public.novedades;
create policy novedades_borrar on public.novedades for delete to authenticated
  using ((select public.es_dueno_del_servidor()));

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.novedades from anon; end if;
end $$;
grant select, insert, update, delete on public.novedades to authenticated;

-- La primera: esta misma versión.
insert into public.novedades (version, fecha, titulo, texto, importancia, publicada) values
  ('0.12.8', '2026-12-06', 'Qué hay de nuevo',
   'Cuando la web traiga algo importante, te lo contamos aquí la primera vez que entres. Lo de antes queda en Ajustes → Novedades.',
   'normal', true)
on conflict (version) do nothing;
