-- Paso 220: el flujo de trabajo con Claude Code. El servidor mide una vez por hora cómo se está usando Claude Code
-- en él (herramientas/metricas-claude/medir.py del repo del servidor: sesiones, tokens, contexto al empezar,
-- sesiones largas, herramientas que más llenan el contexto, metas y alertas) y lo deja aquí con la sesión de la
-- cuenta dueña (estado-servidor/flujo.mjs). La web lo muestra en Servidor → Flujo.
--
--   servidor_flujo   UNA fila por día: la medición más reciente de ese día (de los últimos 7 días, así que cada fila
--                    es una ventana móvil). Con las filas de varias semanas se dibuja la tendencia.
--                    El mismo programa borra lo de hace más de 120 días, así la tabla no crece.
--   Como el resto del servidor (SQL 0033): solo la cuenta dueña del servidor la ve y la escribe.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.servidor_flujo (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia      date not null default (now() at time zone 'America/Santiago')::date,  -- el día en el servidor (Santiago)
  fecha    timestamptz not null default now(),                                    -- cuándo se midió
  datos    jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) <= 32000),
  primary key (owner_id, dia)
);

alter table public.servidor_flujo enable row level security;
drop policy if exists servidor_flujo_dueno on public.servidor_flujo;
create policy servidor_flujo_dueno on public.servidor_flujo for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()))
  with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()));

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.servidor_flujo from anon; end if;
end $$;
grant select, insert, update, delete on public.servidor_flujo to authenticated;
