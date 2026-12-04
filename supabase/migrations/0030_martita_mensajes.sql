-- Paso 139: el buzón de Martita. Todas las puertas (web, consola del servidor, WhatsApp, voz, robot, timers)
-- dejan aquí lo que le dicen, y el cerebro (servicio martita en el servidor, que no se abre a internet) lo recibe
-- al instante por tiempo real y responde en esta misma tabla. Ver «Decisión 2026-12-04: arquitectura de Martita».
--
--   Un mensaje tuyo nace «pendiente». Martita lo toma con martita_tomar() (pasa a «procesando»), y cuando
--   responde inserta su mensaje (autor 'martita', responde_a = el tuyo) y marca el tuyo «listo» (o «error»).
--   Si el servidor se cae a mitad de camino, lo que quedó «procesando» más de 5 minutos se vuelve a tomar
--   (hasta 3 intentos), así nada se pierde ni se responde dos veces.
--   Las respuestas que una puerta tiene que entregar afuera (WhatsApp) llevan entregado = null hasta que salen.
-- (Se puede pegar dos veces sin error: lo que ya existe se salta.)

create table if not exists public.martita_mensajes (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversacion text not null default 'principal' check (length(conversacion) between 1 and 200),
  canal        text not null check (canal in ('web', 'consola', 'whatsapp', 'voz', 'robot', 'timer', 'sistema')),
  autor        text not null check (autor in ('agustin', 'martita', 'sistema')),
  texto        text not null check (length(texto) between 1 and 20000),
  responde_a   uuid references public.martita_mensajes (id) on delete set null,
  id_externo   text,                                       -- id del mensaje en WhatsApp u otra puerta (para no duplicar)
  estado       text not null default 'pendiente'
               check (estado in ('pendiente', 'procesando', 'listo', 'error')),
  intentos     smallint not null default 0,
  tomado       timestamptz,                                -- cuándo lo tomó Martita (para rescatar los que se quedan pegados)
  entregado    timestamptz,                                -- cuándo salió por su puerta (WhatsApp); null = falta
  error        text,
  datos        jsonb not null default '{}'::jsonb,         -- herramientas usadas, tokens, costo, audio...
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now(),
  -- Solo lo que le dicen a Martita espera respuesta; lo de ella nace «listo».
  constraint martita_mensajes_estado_autor check (autor <> 'martita' or estado = 'listo')
);
create index if not exists martita_mensajes_conversacion on public.martita_mensajes (owner_id, conversacion, creado);
create index if not exists martita_mensajes_pendientes on public.martita_mensajes (owner_id, creado)
  where estado in ('pendiente', 'procesando');
create unique index if not exists martita_mensajes_externo on public.martita_mensajes (owner_id, canal, id_externo)
  where id_externo is not null;

-- Solo ves y escribes lo tuyo (como todo lo demás).
alter table public.martita_mensajes enable row level security;
drop policy if exists martita_mensajes_dueno on public.martita_mensajes;
create policy martita_mensajes_dueno on public.martita_mensajes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Lo que escribe Martita nace siempre «listo» (nadie tiene que responderlo); cada cambio anota la hora.
create or replace function public.martita_mensajes_antes() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.autor = 'martita' then new.estado := 'listo'; end if;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists martita_mensajes_antes on public.martita_mensajes;
create trigger martita_mensajes_antes before insert or update on public.martita_mensajes
  for each row execute function public.martita_mensajes_antes();

-- Martita toma el mensaje pendiente más antiguo (o uno que se quedó pegado) sin chocar con otra copia de sí misma.
-- Corre con los permisos de quien la llama (security invoker): la seguridad por fila sigue mandando.
create or replace function public.martita_tomar() returns setof public.martita_mensajes
language sql security invoker set search_path = public as $$
  update martita_mensajes m set estado = 'procesando', tomado = now(), intentos = m.intentos + 1
  where m.id = (
    select id from martita_mensajes
    where autor <> 'martita' and intentos < 3
      and (estado = 'pendiente' or (estado = 'procesando' and tomado < now() - interval '5 minutes'))
    order by creado
    limit 1
    for update skip locked
  )
  returning m.*;
$$;
-- Lo que se quedó sin intentos pasa a «error» para que se vea en la web.
create or replace function public.martita_rendirse() returns integer
language sql security invoker set search_path = public as $$
  with r as (
    update martita_mensajes set estado = 'error', error = coalesce(error, 'Sin respuesta tras 3 intentos')
    where autor <> 'martita' and estado = 'procesando' and intentos >= 3 and tomado < now() - interval '5 minutes'
    returning 1)
  select count(*)::integer from r;
$$;
revoke all on function public.martita_tomar(), public.martita_rendirse() from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then
    revoke all on function public.martita_tomar(), public.martita_rendirse() from anon;
  end if;
end $$;
grant execute on function public.martita_tomar(), public.martita_rendirse() to authenticated;

-- Tiempo real: Martita se entera al instante de lo que le escriben, y la web de lo que ella responde.
do $$ begin
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'martita_mensajes') then
    alter publication supabase_realtime add table public.martita_mensajes;
  end if;
end $$;
