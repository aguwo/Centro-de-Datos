-- Paso 159: conexiones en proyectos compartidos. Decisión 2026-12-05 (Agustín):
--   * Dentro de un proyecto compartido, los editores también conectan. Una conexión entre dos cosas del MISMO proyecto
--     compartido es del proyecto: la ven todos sus miembros (y queda a nombre del dueño, como todo lo de adentro).
--   * Si un editor conecta algo del proyecto con algo de afuera (suyo, o de otro proyecto donde también es editor),
--     esa conexión es solo suya: nadie más la ve, ni el dueño del proyecto. Si sale del proyecto, se borra.
--   * Al dueño le pasa lo mismo: su conexión de algo del proyecto con algo suyo de afuera la ve solo él.
--   * Los lectores no conectan.
--
--   conexiones.compartido_en  el proyecto compartido de la conexión (si une dos cosas de él), o nada. Lo pone la base.
--   conexiones.creado_por     quién la hizo.
-- Reemplaza el control de dueño de las conexiones (paso 147) y deja en validar_conexion solo la regla de pertenece_a
-- (la del dueño ahora es más fina y vive en validar_conexion_dueno).
-- (Se puede pegar dos veces sin error. Va después del SQL 0039 de proyectos compartidos.)

alter table public.conexiones add column if not exists compartido_en uuid references public.nodos (id) on delete set null;
alter table public.conexiones add column if not exists creado_por uuid default auth.uid() references auth.users (id) on delete set null;
create index if not exists conexiones_compartido_idx on public.conexiones (compartido_en) where compartido_en is not null;

-- 1. Antes de guardar: ¿une dos cosas del mismo proyecto compartido? Entonces es del proyecto (y del dueño).
--    Si no, es de quien la hace y nadie más la ve. El dueño de una conexión no se cambia después.
create or replace function public.conexiones_compartido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o record;
  d record;
begin
  if tg_op = 'UPDATE' and new.owner_id <> old.owner_id then
    raise exception 'El dueño de una conexión no se cambia';
  end if;
  select n.owner_id, n.compartido_en into o from public.nodos n where n.id = new.origen_id;
  select n.owner_id, n.compartido_en into d from public.nodos n where n.id = new.destino_id;
  if o.compartido_en is not null and o.compartido_en = d.compartido_en then
    if tg_op = 'INSERT' then new.owner_id := o.owner_id; end if;
    new.compartido_en := o.compartido_en;
  else
    new.compartido_en := null;
  end if;
  return new;
end;
$$;
drop trigger if exists conexiones_compartido on public.conexiones;
create trigger conexiones_compartido
  before insert or update of origen_id, destino_id, owner_id, compartido_en on public.conexiones
  for each row execute function public.conexiones_compartido();

-- 2. Cada punta tiene que ser del dueño de la conexión, o estar en un proyecto compartido donde él es editor.
create or replace function public.validar_conexion_dueno() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.nodos n
      where n.id in (new.origen_id, new.destino_id)
        and (n.owner_id = new.owner_id
             or exists (select 1 from public.miembros m
                        where m.proyecto_id = n.compartido_en and m.usuario_id = new.owner_id and m.aceptado and m.rol = 'editor'))) <> 2 then
    raise exception 'La conexión une nodos de otro usuario';
  end if;
  return new;
end;
$$;

-- validar_conexion se queda solo con la regla de pertenece_a (la de dueño la hace validar_conexion_dueno, que sí
-- ve los nodos de los proyectos compartidos sin mostrarlos).
create or replace function public.validar_conexion() returns trigger
language plpgsql as $$
begin
  if new.relacion = 'pertenece_a' and new.valido_hasta is null then
    raise exception 'pertenece_a ya no existe: para poner algo dentro de una carpeta se cambia su padre_id (mover_nodos)';
  end if;
  return new;
end;
$$;

-- 3. Seguridad por fila: las tuyas, y las de los proyectos compartidos contigo según tu rol.
drop policy if exists conexiones_dueno on public.conexiones;
drop policy if exists conexiones_leer on public.conexiones;
drop policy if exists conexiones_crear on public.conexiones;
drop policy if exists conexiones_editar on public.conexiones;
drop policy if exists conexiones_borrar on public.conexiones;
create policy conexiones_leer on public.conexiones for select to authenticated
  using (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(false)));
create policy conexiones_crear on public.conexiones for insert to authenticated
  with check (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)));
create policy conexiones_editar on public.conexiones for update to authenticated
  using (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)))
  with check (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)));
create policy conexiones_borrar on public.conexiones for delete to authenticated
  using (owner_id = (select auth.uid()) or compartido_en in (select public.proyectos_compartidos_conmigo(true)));

-- 4. Al compartir, mover o dejar de compartir: los nodos (como en el 0039) y además las conexiones que los tocan.
create or replace function public.propagar_compartido(p_raiz uuid, p_valor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ids uuid[];
begin
  perform set_config('centro.propagando', 'si', true);
  with recursive sub as (
    select p_raiz as id
    union all
    select n.id from public.nodos n join sub on n.padre_id = sub.id
  )
  select array_agg(id) into ids from sub;
  update public.nodos n set compartido_en = p_valor
  where n.id = any (ids) and n.compartido_en is distinct from p_valor;
  -- Si algo salió del proyecto, la conexión privada que alguien tenía hacia eso ya no vale: se borra.
  delete from public.conexiones c
  where (c.origen_id = any (ids) or c.destino_id = any (ids))
    and exists (select 1 from public.nodos n
                where n.id in (c.origen_id, c.destino_id) and n.owner_id <> c.owner_id
                  and not exists (select 1 from public.miembros m
                                  where m.proyecto_id = n.compartido_en and m.usuario_id = c.owner_id and m.aceptado and m.rol = 'editor'));
  -- Las demás se recalculan con su trigger (conexiones_compartido): basta con tocarlas.
  update public.conexiones c set compartido_en = c.compartido_en
  where c.origen_id = any (ids) or c.destino_id = any (ids);
  perform set_config('centro.propagando', '', true);
end;
$$;

-- 5. Quien sale de un proyecto pierde sus conexiones privadas hacia él (ya no ve esas cosas).
create or replace function public.miembros_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.propagar_compartido(new.proyecto_id, new.proyecto_id);
    return null;
  end if;
  delete from public.conexiones c
  where c.owner_id = old.usuario_id and c.compartido_en is null
    and exists (select 1 from public.nodos n
                where n.id in (c.origen_id, c.destino_id) and n.compartido_en = old.proyecto_id and n.owner_id <> old.usuario_id);
  if not exists (select 1 from public.miembros m where m.proyecto_id = old.proyecto_id) then
    perform public.propagar_compartido(old.proyecto_id, null);
  end if;
  return null;
end;
$$;

-- Las funciones de trigger no se llaman desde afuera.
do $$
declare f text;
begin
  foreach f in array array['conexiones_compartido()', 'validar_conexion_dueno()', 'propagar_compartido(uuid, uuid)', 'miembros_cambio()'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on function public.%s from anon', f); end if;
    if exists (select from pg_roles where rolname = 'authenticated') then execute format('revoke all on function public.%s from authenticated', f); end if;
  end loop;
end $$;

-- 6. Las conexiones que ya existen: se calcula su compartido_en (si ya compartiste algún proyecto).
update public.conexiones c set compartido_en = c.compartido_en
where exists (select 1 from public.nodos n where n.id in (c.origen_id, c.destino_id) and n.compartido_en is not null);
