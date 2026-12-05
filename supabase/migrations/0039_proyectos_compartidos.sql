-- Paso 156: perfiles y proyectos compartidos. Decisión 2026-12-05: varios usuarios, roles editor y lector,
-- y Martita ve los proyectos compartidos (entra con la sesión de Agustín, así que ve lo mismo que él).
--
--   perfiles   tu @usuario, tu nombre y tu foto (la de Google). Lo ven solo quienes comparten un proyecto contigo;
--              a los demás se los encuentra escribiendo su @usuario exacto (buscar_perfil), no hay lista de gente.
--   miembros   quién más está en un proyecto tuyo: editor (cambia y crea) o lector (solo mira). Primero queda
--              invitado y entra cuando acepta. Se maneja solo con funciones (invitar, responder_invitacion,
--              quitar_miembro): así nadie se pone un rol que no le dieron.
--   nodos.compartido_en  el proyecto compartido donde está el nodo (él mismo, si es el proyecto), o nada.
--              Lo mantiene la base sola (al compartir, al mover, al crear). La seguridad por fila mira esta columna:
--              una sola comparación, sin recorrer el árbol en cada fila.
--   nodos.creado_por / asignado_a  quién lo creó y a quién le toca (para la tarea de un proyecto compartido).
--
-- Reglas:
--   * Todo lo que está dentro de un proyecto compartido es del dueño del proyecto (owner_id), lo cree quien lo cree.
--     Si alguien sale del proyecto o borra su cuenta, lo que hizo se queda.
--   * Los editores crean, cambian, mueven dentro del proyecto y borran (menos el proyecto mismo). Los lectores solo leen.
--   * Solo el dueño invita, cambia roles, mueve el proyecto o lo borra. Cada miembro puede salirse.
--   * No se comparte un proyecto dentro de otro compartido (para que cada nodo esté en un solo proyecto compartido).
--   * Registros (gastos, hábitos, comidas) y conexiones siguen siendo solo tuyos: nada de eso se comparte.
-- (Se puede pegar dos veces sin error.)

-- 1. Perfiles.
create table if not exists public.perfiles (
  id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  usuario text not null unique check (usuario ~ '^[a-z0-9_]{3,20}$'),
  nombre  text check (length(nombre) between 1 and 60),
  -- Solo la foto de la cuenta de Google: una dirección cualquiera avisaría a un tercero cada vez que alguien la ve.
  foto    text check (foto ~ '^https://lh[0-9]\.googleusercontent\.com/' and length(foto) <= 500),
  creado  timestamptz not null default now()
);
alter table public.perfiles enable row level security;

-- 2. Miembros.
create table if not exists public.miembros (
  proyecto_id  uuid not null references public.nodos (id) on delete cascade,
  usuario_id   uuid not null references auth.users (id) on delete cascade,
  rol          text not null check (rol in ('editor', 'lector')),
  aceptado     boolean not null default false,
  invitado_por uuid references auth.users (id) on delete set null,
  creado       timestamptz not null default now(),
  primary key (proyecto_id, usuario_id)
);
create index if not exists miembros_usuario_idx on public.miembros (usuario_id);
alter table public.miembros enable row level security;

-- 3. Las columnas nuevas de nodos.
alter table public.nodos add column if not exists compartido_en uuid references public.nodos (id) on delete set null;
alter table public.nodos add column if not exists creado_por uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.nodos add column if not exists asignado_a uuid references auth.users (id) on delete set null;
create index if not exists nodos_compartido_idx on public.nodos (compartido_en) where compartido_en is not null;
create index if not exists nodos_asignado_idx on public.nodos (asignado_a) where asignado_a is not null;

-- 4. Preguntas que usa la seguridad. Corren con permisos propios para no depender de la seguridad por fila
--    (que a su vez las usa: sin esto se llamarían en círculo). Solo responden sobre quien pregunta.
create or replace function public.proyectos_compartidos_conmigo(p_editar boolean) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select proyecto_id from public.miembros
  where usuario_id = (select auth.uid()) and aceptado and (not p_editar or rol = 'editor');
$$;
-- Los proyectos donde estoy: los míos que tienen miembros y los ajenos donde acepté.
create or replace function public.proyectos_donde_estoy() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.proyecto_id from public.miembros m join public.nodos n on n.id = m.proyecto_id
  where n.owner_id = (select auth.uid())
  union
  select proyecto_id from public.miembros where usuario_id = (select auth.uid()) and aceptado;
$$;
-- Los dueños de los proyectos donde soy miembro (para poder leer sus tipos propios).
create or replace function public.duenos_que_comparten_conmigo() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct n.owner_id from public.miembros m join public.nodos n on n.id = m.proyecto_id
  where m.usuario_id = (select auth.uid()) and m.aceptado;
$$;
-- La gente con que comparto algún proyecto (dueños y miembros, también invitados), para ver su perfil.
create or replace function public.gente_con_que_comparto() returns setof uuid
language sql stable security definer set search_path = '' as $$
  with mios as (
    select m.proyecto_id from public.miembros m join public.nodos n on n.id = m.proyecto_id where n.owner_id = (select auth.uid())
    union
    select proyecto_id from public.miembros where usuario_id = (select auth.uid())
  )
  select m.usuario_id from public.miembros m join mios using (proyecto_id)
  union
  select n.owner_id from public.nodos n join mios on mios.proyecto_id = n.id;
$$;

-- 5. La seguridad por fila de nodos: lo tuyo, y lo de los proyectos compartidos contigo según tu rol.
drop policy if exists nodos_dueno on public.nodos;
drop policy if exists nodos_leer on public.nodos;
drop policy if exists nodos_crear on public.nodos;
drop policy if exists nodos_editar on public.nodos;
drop policy if exists nodos_borrar on public.nodos;
create policy nodos_leer on public.nodos for select to authenticated
  using (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(false)));
create policy nodos_crear on public.nodos for insert to authenticated
  with check (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)));
create policy nodos_editar on public.nodos for update to authenticated
  using (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)))
  with check (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)));
create policy nodos_borrar on public.nodos for delete to authenticated
  using (owner_id = (select auth.uid()) or (id <> compartido_en and compartido_en in (select public.proyectos_compartidos_conmigo(true))));

-- Tipos: además de las plantillas y los tuyos, los del dueño de un proyecto donde estás (sus tareas usan sus tipos).
drop policy if exists tipos_leer on public.tipos;
create policy tipos_leer on public.tipos for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()) or owner_id in (select public.duenos_que_comparten_conmigo()));

-- Perfiles: el tuyo, y el de la gente con que compartes un proyecto. Cada uno escribe solo el suyo.
drop policy if exists perfiles_leer on public.perfiles;
drop policy if exists perfiles_propio on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or id in (select public.gente_con_que_comparto()));
create policy perfiles_propio on public.perfiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Miembros: se leen (los de tus proyectos y tus invitaciones); se cambian solo con las funciones de abajo.
drop policy if exists miembros_leer on public.miembros;
create policy miembros_leer on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid()) or proyecto_id in (select public.proyectos_donde_estoy()));
revoke insert, update, delete on public.miembros from authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.perfiles, public.miembros from anon; end if;
end $$;

-- 6. compartido_en se mantiene solo.
-- propagar_compartido: le pone a un nodo y a todo lo que tiene adentro el proyecto compartido indicado (o nada).
create or replace function public.propagar_compartido(p_raiz uuid, p_valor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('centro.propagando', 'si', true);
  with recursive sub as (
    select p_raiz as id
    union all
    select n.id from public.nodos n join sub on n.padre_id = sub.id
  )
  update public.nodos n set compartido_en = p_valor
  from sub where n.id = sub.id and n.compartido_en is distinct from p_valor;
  perform set_config('centro.propagando', '', true);
end;
$$;

-- Antes de guardar un nodo: calcula compartido_en desde su carpeta, y si se crea dentro de un proyecto
-- compartido queda a nombre del dueño del proyecto, con un tipo del dueño o una plantilla.
create or replace function public.nodos_compartido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  padre record;
  es_raiz boolean;
  tipo_dueno uuid;
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id then
      raise exception 'El dueño de un nodo no se cambia';
    end if;
    if current_setting('centro.propagando', true) = 'si' then return new; end if;
    if new.padre_id is not distinct from old.padre_id and new.compartido_en is not distinct from old.compartido_en then
      return new;
    end if;
    -- El proyecto compartido mismo solo lo mueve su dueño (un editor no lo puede sacar de su lugar).
    if old.compartido_en = old.id and new.padre_id is distinct from old.padre_id and old.owner_id <> (select auth.uid()) then
      raise exception 'Solo el dueño puede mover el proyecto compartido';
    end if;
  end if;

  es_raiz := tg_op = 'UPDATE' and exists (select 1 from public.miembros m where m.proyecto_id = new.id);
  select p.owner_id, p.compartido_en into padre from public.nodos p where p.id = new.padre_id;

  if padre.compartido_en is not null then
    if es_raiz then
      raise exception 'No se puede meter un proyecto compartido dentro de otro compartido';
    end if;
    if tg_op = 'INSERT' and new.owner_id is distinct from padre.owner_id then
      new.owner_id := padre.owner_id;
      -- Su tipo, si es propio de quien lo crea, pasa al del dueño con la misma clave (o a la plantilla).
      if exists (select 1 from public.tipos t where t.id = new.tipo_id and t.owner_id is not null and t.owner_id <> padre.owner_id) then
        select coalesce(
          (select d.id from public.tipos d join public.tipos t on t.clave = d.clave where t.id = new.tipo_id and d.owner_id = padre.owner_id),
          (select d.id from public.tipos d join public.tipos t on t.clave = d.clave where t.id = new.tipo_id and d.owner_id is null))
        into tipo_dueno;
        new.tipo_id := coalesce(tipo_dueno, new.tipo_id);
      end if;
    end if;
    new.compartido_en := padre.compartido_en;
  else
    new.compartido_en := case when es_raiz then new.id end;
  end if;
  return new;
end;
$$;
drop trigger if exists nodos_compartido on public.nodos;
create trigger nodos_compartido
  before insert or update of padre_id, compartido_en, owner_id on public.nodos
  for each row execute function public.nodos_compartido();

-- Después de mover un nodo a otro lado: lo que tiene adentro lo sigue.
create or replace function public.nodos_compartido_despues() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('centro.propagando', true) = 'si' then return null; end if;
  perform public.propagar_compartido(new.id, new.compartido_en);
  return null;
end;
$$;
drop trigger if exists nodos_compartido_despues on public.nodos;
create trigger nodos_compartido_despues
  after update of padre_id on public.nodos
  for each row when (old.compartido_en is distinct from new.compartido_en)
  execute function public.nodos_compartido_despues();

-- Al entrar el primer miembro (o salir el último), el proyecto pasa a ser compartido (o deja de serlo).
create or replace function public.miembros_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.propagar_compartido(new.proyecto_id, new.proyecto_id);
  elsif not exists (select 1 from public.miembros m where m.proyecto_id = old.proyecto_id) then
    perform public.propagar_compartido(old.proyecto_id, null);
  end if;
  return null;
end;
$$;
drop trigger if exists miembros_cambio on public.miembros;
create trigger miembros_cambio
  after insert or delete on public.miembros
  for each row execute function public.miembros_cambio();

-- Pasar todo un subárbol a otro proyecto compartido no es «editar» cada nodo: actualizado_en no se mueve.
create or replace function public.tocar_actualizado_en() returns trigger
language plpgsql as $$
begin
  if tg_table_name = 'nodos'
     and to_jsonb(new) - 'compartido_en' - 'actualizado_en' - 'busqueda' = to_jsonb(old) - 'compartido_en' - 'actualizado_en' - 'busqueda' then
    return new;
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

-- 7. Las funciones para la web y los conectores.
-- buscar_perfil('@ana'): el perfil con ese @usuario exacto, o nada.
create or replace function public.buscar_perfil(p_usuario text) returns table (id uuid, usuario text, nombre text, foto text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.usuario, p.nombre, p.foto from public.perfiles p
  where p.usuario = lower(ltrim(trim(p_usuario), '@'));
$$;

-- invitar(proyecto, '@ana', 'editor'): solo el dueño. Si ya estaba, le cambia el rol (sin volver a pedirle que acepte).
create or replace function public.invitar(p_proyecto uuid, p_usuario text, p_rol text default 'editor') returns void
language plpgsql security definer set search_path = '' as $$
declare
  p record;
  quien uuid;
begin
  select n.owner_id, n.compartido_en, t.clave into p
  from public.nodos n join public.tipos t on t.id = n.tipo_id where n.id = p_proyecto;
  if p.owner_id is distinct from (select auth.uid()) then
    raise exception 'Solo el dueño del proyecto puede invitar';
  end if;
  if p.clave <> 'proyecto' then
    raise exception 'Solo se comparten proyectos';
  end if;
  if p.compartido_en is not null and p.compartido_en <> p_proyecto then
    raise exception 'Este proyecto está dentro de otro compartido: invita desde ese';
  end if;
  if p_rol not in ('editor', 'lector') then
    raise exception 'El rol es editor o lector';
  end if;
  select id into quien from public.perfiles where usuario = lower(ltrim(trim(p_usuario), '@'));
  if quien is null then
    raise exception 'No hay nadie con el usuario @%', lower(ltrim(trim(p_usuario), '@'));
  end if;
  if quien = p.owner_id then
    raise exception 'Ya eres el dueño de este proyecto';
  end if;
  -- Si adentro hay otro proyecto compartido, no se puede (quedaría un compartido dentro de otro).
  if exists (
    with recursive sub as (
      select n.id from public.nodos n where n.padre_id = p_proyecto
      union all
      select n.id from public.nodos n join sub on n.padre_id = sub.id
    )
    select 1 from sub join public.miembros m on m.proyecto_id = sub.id
  ) then
    raise exception 'Adentro hay un subproyecto compartido: deja de compartirlo primero';
  end if;
  insert into public.miembros (proyecto_id, usuario_id, rol, invitado_por)
  values (p_proyecto, quien, p_rol, (select auth.uid()))
  on conflict (proyecto_id, usuario_id) do update set rol = excluded.rol;
end;
$$;

-- responder_invitacion(proyecto, true) entra; con false la rechaza (y se borra).
create or replace function public.responder_invitacion(p_proyecto uuid, p_aceptar boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_aceptar then
    update public.miembros set aceptado = true where proyecto_id = p_proyecto and usuario_id = (select auth.uid());
  else
    delete from public.miembros where proyecto_id = p_proyecto and usuario_id = (select auth.uid());
  end if;
  if not found then raise exception 'No tienes esa invitación'; end if;
end;
$$;

-- quitar_miembro(proyecto, usuario): el dueño saca a quien sea; cada uno se puede sacar a sí mismo (salir).
create or replace function public.quitar_miembro(p_proyecto uuid, p_usuario uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_usuario <> (select auth.uid())
     and not exists (select 1 from public.nodos n where n.id = p_proyecto and n.owner_id = (select auth.uid())) then
    raise exception 'Solo el dueño del proyecto puede sacar a otros';
  end if;
  delete from public.miembros where proyecto_id = p_proyecto and usuario_id = p_usuario;
  if not found then raise exception 'Esa persona no está en el proyecto'; end if;
end;
$$;

-- mis_invitaciones(): las que esperan tu respuesta, con el nombre del proyecto y quién te invitó.
create or replace function public.mis_invitaciones()
returns table (proyecto_id uuid, titulo text, rol text, de_usuario text, de_nombre text, creado timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.proyecto_id, n.titulo, m.rol, p.usuario, p.nombre, m.creado
  from public.miembros m
  join public.nodos n on n.id = m.proyecto_id
  left join public.perfiles p on p.id = n.owner_id
  where m.usuario_id = (select auth.uid()) and not m.aceptado
  order by m.creado;
$$;

-- miembros_de(proyecto): el dueño y los miembros, con su perfil. Solo para quien está en el proyecto.
create or replace function public.miembros_de(p_proyecto uuid)
returns table (usuario_id uuid, usuario text, nombre text, foto text, rol text, aceptado boolean)
language sql stable security definer set search_path = '' as $$
  select n.owner_id, p.usuario, p.nombre, p.foto, 'dueño', true
  from public.nodos n left join public.perfiles p on p.id = n.owner_id
  where n.id = p_proyecto and p_proyecto in (select public.proyectos_donde_estoy())
  union all
  select m.usuario_id, p.usuario, p.nombre, p.foto, m.rol, m.aceptado
  from public.miembros m left join public.perfiles p on p.id = m.usuario_id
  where m.proyecto_id = p_proyecto and p_proyecto in (select public.proyectos_donde_estoy());
$$;

-- Permisos de llamada. Las 4 preguntas de la seguridad las necesita quien consulta (la seguridad por fila corre
-- con sus permisos), y solo responden sobre él. propagar_compartido y las de los triggers NO se abren: con
-- propagar_compartido cualquiera podría marcar nodos ajenos como parte de un proyecto suyo y leerlos.
do $$
declare f text;
begin
  foreach f in array array['propagar_compartido(uuid, uuid)', 'nodos_compartido()', 'nodos_compartido_despues()', 'miembros_cambio()',
    'proyectos_compartidos_conmigo(boolean)', 'proyectos_donde_estoy()', 'duenos_que_comparten_conmigo()', 'gente_con_que_comparto()',
    'buscar_perfil(text)', 'invitar(uuid, text, text)', 'responder_invitacion(uuid, boolean)',
    'quitar_miembro(uuid, uuid)', 'mis_invitaciones()', 'miembros_de(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on function public.%s from anon', f); end if;
    if exists (select from pg_roles where rolname = 'authenticated') then execute format('revoke all on function public.%s from authenticated', f); end if;
  end loop;
  foreach f in array array['proyectos_compartidos_conmigo(boolean)', 'proyectos_donde_estoy()', 'duenos_que_comparten_conmigo()',
    'gente_con_que_comparto()', 'buscar_perfil(text)', 'invitar(uuid, text, text)', 'responder_invitacion(uuid, boolean)',
    'quitar_miembro(uuid, uuid)', 'mis_invitaciones()', 'miembros_de(uuid)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 8. Tiempo real: que los cambios de miembros y perfiles también lleguen a la web.
do $$ begin
  if exists (select from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'miembros') then
      alter publication supabase_realtime add table public.miembros;
    end if;
  end if;
end $$;
