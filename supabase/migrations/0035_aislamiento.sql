-- Paso 147: cada cuenta queda aislada también al ESCRIBIR. Decisión 2026-12-05: varios usuarios.
-- La seguridad por fila (paso 5) ya impedía VER lo ajeno, pero no impedía APUNTAR a lo ajeno: quien supiera el
-- id de un nodo o de un tipo de otra cuenta podía colgarle un registro, una conexión o usar ese tipo privado
-- (y así impedirle a su dueño borrarlo). Los controles que existían corrían con los permisos de quien escribe,
-- y como la seguridad por fila le esconde lo ajeno, «no veo ningún nodo de otro» pasaba siempre.
-- Desde aquí los controles corren con permisos propios (security definer): miran el dueño real sin mostrarle
-- nada a quien escribe, que solo recibe «es de otro usuario o no existe».
--
--   nodos       tipo_id   tiene que ser una plantilla (sin dueño) o un tipo tuyo.
--   conexiones  origen y destino tienen que ser tuyos (validar_conexion ya lo decía, pero no veía lo ajeno).
--   registros   nodo_id y otro_id tienen que ser tuyos.
--   (padre_id ya estaba bien: revisar_padre no encuentra la carpeta ajena y rechaza.)
--
-- Además, dos índices para que borrar nodos siga siendo rápido con muchas cuentas: al borrar un nodo, Postgres
-- busca quién lo tenía de carpeta (padre_id) o de «otro» en un registro (otro_id).
-- (Se puede pegar dos veces sin error.)

-- 1. Nodos: el tipo es una plantilla o es tuyo.
create or replace function public.validar_tipo_del_nodo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.tipos t where t.id = new.tipo_id and (t.owner_id is null or t.owner_id = new.owner_id)
  ) then
    raise exception 'El tipo es de otro usuario o no existe';
  end if;
  return new;
end;
$$;
drop trigger if exists nodos_validar_tipo on public.nodos;
create trigger nodos_validar_tipo
  before insert or update of tipo_id, owner_id on public.nodos
  for each row execute function public.validar_tipo_del_nodo();

-- 2. Conexiones: origen y destino son tuyos. Va en un trigger aparte (y no en validar_conexion) para no
--    tocar las otras reglas de las conexiones, que dependen de si ya se pegó el SQL 0026.
create or replace function public.validar_conexion_dueno() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.nodos n
      where n.id in (new.origen_id, new.destino_id) and n.owner_id = new.owner_id) <> 2 then
    raise exception 'La conexión une nodos de otro usuario';
  end if;
  return new;
end;
$$;
drop trigger if exists conexiones_validar_dueno on public.conexiones;
create trigger conexiones_validar_dueno
  before insert or update of origen_id, destino_id, owner_id on public.conexiones
  for each row execute function public.validar_conexion_dueno();

-- 3. Registros: el nodo y el «otro» (categoría, cuenta destino) son tuyos.
create or replace function public.validar_registro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nodo_id is not null and not exists (
    select 1 from public.nodos n where n.id = new.nodo_id and n.owner_id = new.owner_id
  ) then
    raise exception 'El registro apunta a un nodo de otro usuario o que no existe';
  end if;
  if new.otro_id is not null and not exists (
    select 1 from public.nodos n where n.id = new.otro_id and n.owner_id = new.owner_id
  ) then
    raise exception 'El registro apunta a un nodo de otro usuario o que no existe';
  end if;
  return new;
end;
$$;
drop trigger if exists registros_validar on public.registros;
create trigger registros_validar
  before insert or update of nodo_id, otro_id, owner_id on public.registros
  for each row execute function public.validar_registro();

-- Son funciones de trigger: nadie las puede llamar sueltas, pero igual se les quitan los permisos de llamada.
revoke all on function public.validar_tipo_del_nodo(), public.validar_conexion_dueno(), public.validar_registro() from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then
    revoke all on function public.validar_tipo_del_nodo(), public.validar_conexion_dueno(), public.validar_registro() from anon;
  end if;
end $$;

-- 4. Índices para borrar rápido.
create index if not exists nodos_padre_id_idx  on public.nodos (padre_id) where padre_id is not null;
create index if not exists registros_otro_idx on public.registros (otro_id) where otro_id is not null;

-- 5. Revisión: cuántos cruces entre cuentas hay HOY (los controles solo frenan lo nuevo). Tienen que salir todos en 0.
select
  (select count(*) from public.nodos n join public.tipos t on t.id = n.tipo_id
     where t.owner_id is not null and t.owner_id <> n.owner_id)                               as nodos_con_tipo_ajeno,
  (select count(*) from public.nodos n join public.nodos p on p.id = n.padre_id
     where p.owner_id <> n.owner_id)                                                          as nodos_en_carpeta_ajena,
  (select count(*) from public.conexiones c join public.nodos n on n.id in (c.origen_id, c.destino_id)
     where n.owner_id <> c.owner_id)                                                          as conexiones_cruzadas,
  (select count(*) from public.registros r join public.nodos n on n.id in (r.nodo_id, r.otro_id)
     where n.owner_id <> r.owner_id)                                                          as registros_cruzados;
