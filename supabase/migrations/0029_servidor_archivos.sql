-- Paso 137b: ver los archivos del servidor desde la web. El servidor no se abre a internet, así que la web no puede
-- pedirle nada directo: deja un «pedido» aquí (qué carpeta o archivo quiere ver) y el programa del panel
-- (estado-servidor/enviar.mjs + archivos.mjs), que ya está conectado con tu sesión, lo contesta en la misma fila.
-- La web se entera de la respuesta al instante por tiempo real.
--
-- El servidor SOLO LEE, y solo dentro de las carpetas permitidas (por defecto /srv/servidor y /srv/datos);
-- lo que parece secreto (.env, secretos/, llaves, .git) no se abre. Los pedidos de más de 1 hora se borran solos.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.servidor_pedidos (
  id         bigint generated always as identity primary key,
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  equipo     text not null default 'servidor',
  tipo       text not null check (tipo in ('raices', 'carpeta', 'archivo')),
  ruta       text check (char_length(ruta) <= 1024),
  creado     timestamptz not null default now(),
  respondido timestamptz,                 -- null mientras el servidor no lo contesta
  respuesta  jsonb,                       -- lo que hay en la carpeta, o el contenido del archivo
  error      text                         -- o por qué no se pudo
);
create index if not exists servidor_pedidos_pendientes on public.servidor_pedidos (owner_id, equipo, creado) where respondido is null;

alter table public.servidor_pedidos enable row level security;
drop policy if exists servidor_pedidos_dueno on public.servidor_pedidos;
create policy servidor_pedidos_dueno on public.servidor_pedidos for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

do $$
begin
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'servidor_pedidos') then
    alter publication supabase_realtime add table public.servidor_pedidos;
  end if;
end $$;
