-- Paso 306 (D2): los bloques que programa la IA de cada persona. Decisión 2026-12-22.
--
--   bloques           uno por bloque: de quién es, su nombre, su versión, en qué página aparece y si se comparte.
--   bloque_versiones  el código y el manifiesto (qué datos y qué sitios usa) de cada versión. No se cambian ni se borran.
--                     El código solo corre en la caja aislada de la web (docs/js/caja.js): aquí es texto.
--   bloque_permisos   lo que cada persona deja hacer a cada bloque y qué versión aprobó. Nadie hereda lo de otro.
--   bloques_apagados  el apagado general: lo leen todas las cuentas y lo cambia solo la cuenta dueña del servidor.
--
-- Todo se escribe con las funciones de abajo; las tablas solo se leen. No hay cómo borrar: se archiva.
-- Una IA conectada (MCP) crea y cambia bloques, pero no puede darles internet ni escritura, encenderlos, compartirlos
-- ni levantar un apagado: eso lo hace la persona en la web.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.bloques (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  nombre        text not null check (length(btrim(nombre)) between 1 and 80),
  para_que      text not null default '' check (length(para_que) <= 500),
  version       integer not null default 1 check (version between 1 and 1000),
  pagina_id     uuid references public.nodos (id) on delete set null, -- dónde aparece, hasta que la página lo guarda
  compartido_en uuid references public.nodos (id) on delete set null, -- el proyecto compartido donde se ofrece
  archivado     boolean not null default false,
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now()
);
create index if not exists bloques_owner on public.bloques (owner_id);
create index if not exists bloques_compartido on public.bloques (compartido_en) where compartido_en is not null;

create table if not exists public.bloque_versiones (
  bloque_id  uuid not null references public.bloques (id) on delete cascade,
  version    integer not null,
  codigo     text not null check (octet_length(codigo) between 1 and 100000),
  manifiesto jsonb not null check (jsonb_typeof(manifiesto) = 'object' and jsonb_typeof(manifiesto -> 'permisos') = 'array'
               and jsonb_typeof(manifiesto -> 'sitios') = 'array' and octet_length(manifiesto::text) <= 16000),
  creado     timestamptz not null default now(),
  primary key (bloque_id, version)
);

create table if not exists public.bloque_permisos (
  usuario_id  uuid not null references auth.users (id) on delete cascade,
  bloque_id   uuid not null references public.bloques (id) on delete cascade,
  version     integer not null,                 -- la versión que esta persona aprobó: esa es la que corre
  encendido   boolean not null default false,
  internet    boolean not null default false,   -- aceptó todos los sitios de esa versión
  escribir    boolean not null default false,   -- confirmó la primera escritura
  visto       boolean not null default false,   -- ya vio el aviso de qué usa
  actualizado timestamptz not null default now(),
  primary key (usuario_id, bloque_id),
  foreign key (bloque_id, version) references public.bloque_versiones (bloque_id, version) on delete cascade
);

create table if not exists public.bloques_apagados (
  cual  text primary key check (cual = 'todos' or cual ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  desde timestamptz not null default now()
);

alter table public.bloques enable row level security;
alter table public.bloque_versiones enable row level security;
alter table public.bloque_permisos enable row level security;
alter table public.bloques_apagados enable row level security;

-- ¿Quien pide es una IA conectada? Los conectores traen client_id en su token; Martita entra por el mismo MCP con una
-- sesión normal, y ahí lo dice el canal que pone el servidor MCP (0049).
create or replace function public.pide_una_ia() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.historial_claims() ->> 'client_id', '') <> '' or public.historial_canal() = 'mcp';
$$;

-- Los bloques de otras personas que me ofrecen en un proyecto donde estamos las dos (si una sale, deja de verse).
create or replace function public.bloques_compartidos_conmigo() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.id from public.bloques b
  where not b.archivado and b.compartido_en in (select public.proyectos_donde_estoy())
    and (exists (select 1 from public.nodos n where n.id = b.compartido_en and n.owner_id = b.owner_id)
      or exists (select 1 from public.miembros m where m.proyecto_id = b.compartido_en and m.usuario_id = b.owner_id and m.aceptado));
$$;

drop policy if exists bloques_leer on public.bloques;
create policy bloques_leer on public.bloques for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select public.bloques_compartidos_conmigo()));
drop policy if exists bloque_versiones_leer on public.bloque_versiones;
create policy bloque_versiones_leer on public.bloque_versiones for select to authenticated
  -- Su dueño, todas. Los demás, solo la que se ofrece hoy y la que cada uno aprobó: una vieja, de antes de compartirlo,
  -- pudo llevar algo privado escrito en el código. (bloques ya filtra con bloques_leer.)
  using (exists (select 1 from public.bloques b where b.id = bloque_id and (b.owner_id = (select auth.uid()) or b.version = bloque_versiones.version
    or exists (select 1 from public.bloque_permisos p where p.bloque_id = b.id and p.usuario_id = (select auth.uid()) and p.version = bloque_versiones.version))));
drop policy if exists bloque_permisos_leer on public.bloque_permisos;
create policy bloque_permisos_leer on public.bloque_permisos for select to authenticated
  using (usuario_id = (select auth.uid()));
drop policy if exists bloques_apagados_leer on public.bloques_apagados;
create policy bloques_apagados_leer on public.bloques_apagados for select to authenticated using (true);

do $$ declare t text; begin
  foreach t in array array['bloques', 'bloque_versiones', 'bloque_permisos', 'bloques_apagados'] loop
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    execute format('revoke all on public.%I from public, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Lo que un manifiesto escribe (crear, cambiar, archivar, anotar), para saber si una versión nueva pide más que antes.
create or replace function public.bloque_escrituras(p_manifiesto jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(p), '[]'::jsonb) from jsonb_array_elements_text(p_manifiesto -> 'permisos') p where p not like 'leer:%';
$$;

-- Crear (p_bloque vacío) o guardar una versión nueva. Lo que venga vacío queda como estaba.
-- Nace encendido y sin internet ni escritura. Al cambiarlo, conserva lo aceptado solo si no pide sitios ni escrituras nuevas.
create or replace function public.guardar_bloque(p_bloque uuid, p_nombre text, p_para_que text, p_codigo text, p_manifiesto jsonb, p_pagina uuid)
returns table (id uuid, version integer, encendido boolean, internet boolean, escribir boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare yo uuid := auth.uid(); b public.bloques; antes public.bloque_versiones; ahora public.bloque_versiones;
begin
  if yo is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if p_pagina is not null and not exists (select 1 from public.nodos n where n.id = p_pagina and not n.archivado
      and (n.owner_id = yo or n.compartido_en in (select public.proyectos_compartidos_conmigo(false)))) then
    raise exception 'No existe esa página' using errcode = 'P0002';
  end if;
  if p_bloque is null then
    if p_codigo is null or p_manifiesto is null then raise exception 'Faltan el código o el manifiesto' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtext('bloques:' || yo::text));
    if (select count(*) from public.bloques x where x.owner_id = yo) >= 200 then raise exception 'Llegaste a 200 bloques programados' using errcode = '54000'; end if;
    insert into public.bloques (owner_id, nombre, para_que, pagina_id) values (yo, p_nombre, coalesce(p_para_que, ''), p_pagina) returning * into b;
    insert into public.bloque_versiones (bloque_id, version, codigo, manifiesto) values (b.id, 1, p_codigo, p_manifiesto);
    insert into public.bloque_permisos (usuario_id, bloque_id, version, encendido) values (yo, b.id, 1, true);
  else
    select * into b from public.bloques x where x.id = p_bloque and x.owner_id = yo for update;
    if not found then raise exception 'No existe ese bloque o no es tuyo' using errcode = 'P0002'; end if;
    if b.archivado then raise exception 'Ese bloque está archivado: recupéralo en la web antes de cambiarlo' using errcode = '22023'; end if;
    if p_codigo is not null or p_manifiesto is not null then
      select * into antes from public.bloque_versiones v where v.bloque_id = b.id and v.version = b.version;
      insert into public.bloque_versiones (bloque_id, version, codigo, manifiesto)
        values (b.id, b.version + 1, coalesce(p_codigo, antes.codigo), coalesce(p_manifiesto, antes.manifiesto)) returning * into ahora;
      update public.bloque_permisos p set version = ahora.version, actualizado = now(),
        -- También si lee algo nuevo: juntar internet con más datos tuyos lo decides tú de nuevo.
        internet = p.internet and (ahora.manifiesto -> 'sitios') <@ (antes.manifiesto -> 'sitios') and (ahora.manifiesto -> 'permisos') <@ (antes.manifiesto -> 'permisos'),
        escribir = p.escribir and public.bloque_escrituras(ahora.manifiesto) <@ public.bloque_escrituras(antes.manifiesto),
        visto = p.visto and (ahora.manifiesto -> 'permisos') <@ (antes.manifiesto -> 'permisos') and (ahora.manifiesto -> 'sitios') <@ (antes.manifiesto -> 'sitios')
      where p.bloque_id = b.id and p.usuario_id = yo;
    end if;
    update public.bloques x set nombre = coalesce(p_nombre, x.nombre), para_que = coalesce(p_para_que, x.para_que),
      version = coalesce(ahora.version, x.version), pagina_id = coalesce(p_pagina, x.pagina_id), actualizado = now()
    where x.id = b.id;
  end if;
  return query select p.bloque_id, p.version, p.encendido, p.internet, p.escribir from public.bloque_permisos p where p.bloque_id = b.id and p.usuario_id = yo;
end $$;

-- Lo que decide la persona en la web. p_version es la que tenía a la vista: si el bloque cambió entremedio, no vale.
create or replace function public.permitir_bloque(p_bloque uuid, p_version integer, p_encendido boolean, p_internet boolean, p_escribir boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); b public.bloques; mia integer;
begin
  if yo is null or public.pide_una_ia() then raise exception 'Los permisos de un bloque los da la persona, en la web' using errcode = '42501'; end if;
  select * into b from public.bloques x where x.id = p_bloque and (x.owner_id = yo or x.id in (select public.bloques_compartidos_conmigo())) for share;
  if not found then raise exception 'No existe ese bloque' using errcode = 'P0002'; end if;
  select p.version into mia from public.bloque_permisos p where p.bloque_id = b.id and p.usuario_id = yo;
  if p_version is distinct from b.version and p_version is distinct from mia then
    raise exception 'El bloque cambió: míralo de nuevo antes de aceptar' using errcode = '40001';
  end if;
  insert into public.bloque_permisos (usuario_id, bloque_id, version, encendido, internet, escribir, visto)
    values (yo, b.id, p_version, p_encendido, p_internet, p_escribir, true)
  on conflict (usuario_id, bloque_id) do update set version = excluded.version, encendido = excluded.encendido,
    internet = excluded.internet, escribir = excluded.escribir, visto = true, actualizado = now();
end $$;

-- La página ya guardó dónde va (o la persona lo quitó de ahí): deja de aparecer solo al final.
create or replace function public.bloque_ya_puesto(p_bloque uuid, p_pagina uuid) returns void
language sql security definer set search_path = '' as $$
  update public.bloques set pagina_id = null where id = p_bloque and owner_id = auth.uid() and pagina_id = p_pagina;
$$;

-- Archivar lo puede pedir también su IA (se recupera); recuperarlo, solo la persona.
create or replace function public.archivar_bloque(p_bloque uuid, p_archivado boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not p_archivado and public.pide_una_ia() then raise exception 'Un bloque se recupera en la web' using errcode = '42501'; end if;
  update public.bloques set archivado = p_archivado, actualizado = now() where id = p_bloque and owner_id = auth.uid();
  if not found then raise exception 'No existe ese bloque o no es tuyo' using errcode = 'P0002'; end if;
end $$;

-- Ofrecerlo en un proyecto compartido donde estás (vacío: dejar de compartirlo). No le da permisos a nadie.
create or replace function public.compartir_bloque(p_bloque uuid, p_proyecto uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.pide_una_ia() then raise exception 'Un bloque se comparte en la web' using errcode = '42501'; end if;
  if p_proyecto is not null and p_proyecto not in (select public.proyectos_donde_estoy()) then
    raise exception 'No estás en ese proyecto compartido' using errcode = '42501';
  end if;
  update public.bloques set compartido_en = p_proyecto, actualizado = now() where id = p_bloque and owner_id = auth.uid();
  if not found then raise exception 'No existe ese bloque o no es tuyo' using errcode = 'P0002'; end if;
end $$;

-- El apagado general: 'todos' o el id de un bloque, para todas las cuentas. Solo la cuenta dueña, en la web.
create or replace function public.apagar_bloques(p_cual text, p_apagado boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.pide_una_ia() or not public.es_dueno_del_servidor() then
    raise exception 'Solo la cuenta dueña apaga bloques para todos' using errcode = '42501';
  end if;
  if p_apagado then insert into public.bloques_apagados (cual) values (p_cual) on conflict do nothing;
  else delete from public.bloques_apagados where cual = p_cual; end if;
end $$;

-- Para poder apagar uno, la cuenta dueña ve el nombre, de quién es y qué usa cada bloque. Nunca su código ni sus datos.
create or replace function public.bloques_de_todos()
returns table (id uuid, nombre text, de text, manifiesto jsonb, archivado boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, b.nombre, coalesce(p.nombre, p.usuario, 'otra cuenta'), v.manifiesto, b.archivado
  from public.bloques b join public.bloque_versiones v on v.bloque_id = b.id and v.version = b.version
  left join public.perfiles p on p.id = b.owner_id
  where public.es_dueno_del_servidor() and not public.pide_una_ia()
  order by b.actualizado desc;
$$;

do $$ declare f text; begin
  foreach f in array array['pide_una_ia()', 'bloques_compartidos_conmigo()', 'bloque_escrituras(jsonb)', 'guardar_bloque(uuid, text, text, text, jsonb, uuid)',
    'permitir_bloque(uuid, integer, boolean, boolean, boolean)', 'bloque_ya_puesto(uuid, uuid)', 'archivar_bloque(uuid, boolean)',
    'compartir_bloque(uuid, uuid)', 'apagar_bloques(text, boolean)', 'bloques_de_todos()'] loop
    execute 'revoke all on function public.' || f || ' from public';
    if exists (select from pg_roles where rolname = 'anon') then execute 'revoke all on function public.' || f || ' from anon'; end if;
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- En tiempo real: un bloque nuevo aparece solo, y un apagado llega al momento a todas las pantallas abiertas.
do $$ declare t text; begin
  if not exists (select from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
  foreach t in array array['bloques', 'bloque_permisos', 'bloques_apagados'] loop
    if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
