-- Paso 335: las conversaciones de Claude Code en el servidor, para leerlas y buscar en ellas desde el gestor de planes.
-- Las sube estado-servidor con tu sesión, ya sin claves. No son nodos: no salen en el buscador, el mapa, el historial ni el MCP.
--   conversaciones          una por conversación; `sesion` es el área.tema con que la web la une a su plan y paso.
--   conversacion_mensajes   lo que se dijo (tú y Claude) y, resumido en `hizo`, lo que hizo. Sin pensamientos ni resultados.
-- Solo el dueño del servidor, y solo lo suyo (como en el 0033). (Se puede pegar dos veces sin error.)

create table if not exists public.conversaciones (
  id        uuid primary key,
  owner_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sesion    text check (length(sesion) <= 80),
  titulo    text not null default '' check (length(titulo) <= 200),
  modelo    text not null default '' check (length(modelo) <= 40),
  desde     timestamptz not null default now(),
  hasta     timestamptz not null default now(),
  leido     bigint not null default 0,        -- hasta qué byte del archivo del servidor ya está guardado
  unique (owner_id, id)
);
create index if not exists conversaciones_hasta on public.conversaciones (owner_id, hasta desc);
create index if not exists conversaciones_sesion on public.conversaciones (owner_id, sesion);

create table if not exists public.conversacion_mensajes (
  id           uuid not null,
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversacion uuid not null,
  orden        bigint not null,               -- el byte del archivo donde estaba: ordena y no se repite
  quien        text not null check (quien in ('yo', 'claude')),
  texto        text not null default '' check (length(texto) <= 24000),
  hizo         jsonb not null default '[]'::jsonb check (jsonb_typeof(hizo) = 'array'),
  hora         timestamptz,
  busqueda     tsvector generated always as (to_tsvector('spanish', texto)) stored,
  primary key (conversacion, id),
  foreign key (owner_id, conversacion) references public.conversaciones (owner_id, id) on delete cascade
);
create index if not exists conversacion_mensajes_orden on public.conversacion_mensajes (conversacion, orden);
create index if not exists conversacion_mensajes_busqueda on public.conversacion_mensajes using gin (busqueda);

do $$ declare t text; begin
  foreach t in array array['conversaciones', 'conversacion_mensajes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_dueno', t);
    execute format('create policy %I on public.%I for all to authenticated
      using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()))
      with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()))', t || '_dueno', t);
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    execute format('revoke all on public.%I from public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Buscar en todas. security invoker: manda la seguridad por fila. Lo más nuevo primero, uno por conversación.
create or replace function public.buscar_conversaciones(q text, tope integer default 12)
returns table (conversacion uuid, mensaje uuid, orden bigint, sesion text, titulo text, hasta timestamptz, extracto text)
language sql stable security invoker set search_path = '' as $$
  with pregunta as (select pg_catalog.websearch_to_tsquery('spanish', left(q, 200)) as c),
  unos as (
    select distinct on (m.conversacion) m.conversacion, m.id, m.orden, m.texto
    from public.conversacion_mensajes m, pregunta p
    where m.busqueda @@ p.c
    order by m.conversacion, m.orden desc
  )
  select u.conversacion, u.id, u.orden, c.sesion, c.titulo, c.hasta,
    pg_catalog.ts_headline('spanish', u.texto, p.c, 'MaxFragments=1, MaxWords=22, MinWords=8, StartSel="", StopSel=""')
  from unos u join public.conversaciones c on c.id = u.conversacion, pregunta p
  order by c.hasta desc
  limit least(greatest(tope, 1), 50);
$$;
revoke all on function public.buscar_conversaciones(text, integer) from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on function public.buscar_conversaciones(text, integer) from anon; end if;
end $$;
grant execute on function public.buscar_conversaciones(text, integer) to authenticated;

notify pgrst, 'reload schema';
