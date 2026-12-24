-- Paso 337: escribirles a las sesiones de Claude Code desde el gestor de planes.
--   conversacion_sesiones  a cuáles se les puede escribir (los encargos aprobados), si trabajan y qué preguntan.
--                          Las pone el servidor (estado-servidor/ordenes.mjs).
--   conversacion_ordenes   lo que escribes: un mensaje, una respuesta, detener o una pregunta al margen.
-- Solo el dueño del servidor y solo desde la web: una IA conectada (token con client_id) no puede, porque un mensaje
-- aquí llega a una sesión con acceso completo. (Se puede pegar dos veces sin error.)

create table if not exists public.conversacion_sesiones (
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sesion     text not null check (length(sesion) <= 80),
  trabajando boolean not null default false,
  pregunta   jsonb,
  visto      timestamptz not null default now(),
  primary key (owner_id, sesion)
);

create table if not exists public.conversacion_ordenes (
  id        uuid primary key default gen_random_uuid(),
  owner_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sesion    text not null check (length(sesion) <= 80),
  tipo      text not null check (tipo in ('mensaje', 'responder', 'detener', 'margen')),
  cuando    text not null default 'despues' check (cuando in ('despues', 'ahora')),
  texto     text not null default '' check (length(texto) <= 4000),
  datos     jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 8000),
  estado    text not null default 'pendiente' check (estado in ('pendiente', 'entregada', 'hecha', 'fallo')),
  respuesta text not null default '' check (length(respuesta) <= 8000),
  creado    timestamptz not null default now()
);
create index if not exists conversacion_ordenes_sesion on public.conversacion_ordenes (owner_id, sesion, creado);
create index if not exists conversacion_ordenes_abiertas on public.conversacion_ordenes (owner_id, creado) where estado in ('pendiente', 'entregada');

do $$ declare t text; begin
  foreach t in array array['conversacion_sesiones', 'conversacion_ordenes'] loop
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

notify pgrst, 'reload schema';
