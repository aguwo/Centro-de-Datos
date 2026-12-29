-- Plan «archivos en el centro de datos», paso 8: unir la galería de fotos (Immich) con el centro, sin un nodo por foto.
--   galeria_vinculos   persona o ciudad de la galería ↔ nodo (vale para todas sus fotos) o una foto suelta ↔ nodo.
--                      Lo quitado queda marcado (no se borra), para que no vuelva a ponerse solo.
--   galeria_preguntas  lo que falta saber de las fotos; cada cosa se pregunta una sola vez.
-- Solo el dueño del servidor (la galería es suya), desde la web o el servidor; una IA conectada no las ve.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.galeria_vinculos (
  owner_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nodo_id   uuid not null references public.nodos (id) on delete cascade,
  clase     text not null check (clase in ('persona', 'lugar', 'foto')),
  immich_id text not null check (length(immich_id) between 1 and 200),
  relacion  text not null default 'trata_sobre' check (relacion in ('trata_sobre', 'relacionado_con')),
  origen    text not null default 'agustin' check (origen in ('auto', 'agustin')),
  quitado   boolean not null default false,
  creado    timestamptz not null default now(),
  primary key (owner_id, nodo_id, clase, immich_id)
);
create index if not exists galeria_vinculos_nodo on public.galeria_vinculos (nodo_id);

create table if not exists public.galeria_preguntas (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  clase      text not null check (clase in ('persona', 'lugar', 'foto')),
  immich_id  text not null check (length(immich_id) between 1 and 200),
  texto      text not null check (length(texto) <= 300),
  estado     text not null default 'pendiente' check (estado in ('pendiente', 'preguntada', 'respondida', 'descartada')),
  respuesta  text check (length(respuesta) <= 1000),
  preguntada timestamptz,
  creado     timestamptz not null default now(),
  unique (owner_id, clase, immich_id)
);

alter table public.galeria_vinculos enable row level security;
alter table public.galeria_preguntas enable row level security;

drop policy if exists galeria_vinculos_dueno on public.galeria_vinculos;
create policy galeria_vinculos_dueno on public.galeria_vinculos for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = ''
    and exists (select 1 from public.nodos n where n.id = nodo_id and n.owner_id = (select auth.uid())));

drop policy if exists galeria_preguntas_dueno on public.galeria_preguntas;
create policy galeria_preguntas_dueno on public.galeria_preguntas for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.galeria_vinculos, public.galeria_preguntas from anon; end if;
end $$;
revoke all on public.galeria_vinculos, public.galeria_preguntas from public;
grant select, insert, update, delete on public.galeria_vinculos, public.galeria_preguntas to authenticated;

notify pgrst, 'reload schema';
