-- Resumen de las notas largas: una o dos líneas, con quién y cuándo lo escribió, y si la nota cambió después.
-- Lo escribe la IA que guarda (no se llama a otra). Va en columnas de nodos, así lo cubren la seguridad por fila, el
-- historial y deshacer. Quién, cuándo y sobre qué texto se escribió los pone solo la base. (Se puede pegar dos veces.)

alter table public.nodos add column if not exists resumen       text;
alter table public.nodos add column if not exists resumen_quien text;
alter table public.nodos add column if not exists resumen_en    timestamptz;
alter table public.nodos add column if not exists resumen_de    text; -- huella del contenido que resume

-- Corre también si el resumen llega igual que estaba: así se vuelve a firmar el que sigue valiendo. Va antes de
-- nodos_propias (orden alfabético). Al deshacer vuelve la firma que tenía, no la de quien deshace.
create or replace function public.nodos_firmar_resumen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('centro.deshace', true), '') <> '' then return new; end if;
  if coalesce(pg_catalog.btrim(new.resumen), '') = '' then
    new.resumen := null; new.resumen_quien := null; new.resumen_en := null; new.resumen_de := null;
  else
    new.resumen_quien := public.historial_quien();
    new.resumen_en := pg_catalog.now();
    new.resumen_de := pg_catalog.md5(coalesce(new.contenido, ''));
  end if;
  return new;
end;
$$;
revoke execute on function public.nodos_firmar_resumen() from public;

drop trigger if exists nodos_firmar_resumen on public.nodos;
create trigger nodos_firmar_resumen before insert or update of resumen, resumen_quien, resumen_en, resumen_de on public.nodos
  for each row execute function public.nodos_firmar_resumen();

-- Ponerle el resumen a una nota no es editarla: no cambia «última edición». El historial igual lo anota (y se deshace).
create or replace function public.nodos_propias() returns trigger
language plpgsql set search_path = '' as $$
declare cambios jsonb;
begin
  if coalesce(current_setting('centro.sin_historial', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    -- Al deshacer un borrado vuelve la fila tal cual era (con quién la creó y cuántas veces se cambió).
    if coalesce(current_setting('centro.deshace', true), '') <> '' and new.creado_quien is not null then return new; end if;
    new.creado_quien  := public.historial_quien();
    new.creado_canal  := public.historial_canal();
    new.editado_por   := auth.uid();
    new.editado_quien := new.creado_quien;
    new.ediciones     := 0;
    new.archivado_en  := case when new.archivado then now() end;
    new.abierto_en    := null;
    return new;
  end if;
  -- Lo propio lo pone solo la base: si alguien lo manda en un update, se ignora (si no, una IA podría reescribir
  -- su propia huella). abierto_en sí se acepta: marcar_abierto lo escribe por este mismo camino.
  new.creado_quien  := old.creado_quien;
  new.creado_canal  := old.creado_canal;
  new.editado_por   := old.editado_por;
  new.editado_quien := old.editado_quien;
  new.ediciones     := old.ediciones;
  new.archivado_en  := old.archivado_en;
  cambios := public.historial_diferencia(to_jsonb(old), to_jsonb(new), public.historial_ignorar('nodos'));
  if cambios - array['resumen', 'resumen_quien', 'resumen_en', 'resumen_de'] = '{}'::jsonb then
    -- Abrir, propagar compartido_en, resumir o tocar solo lo calculado no es editar: no cambia la fecha de edición.
    new.actualizado_en := old.actualizado_en;
    return new;
  end if;
  new.editado_por   := auth.uid();
  new.editado_quien := public.historial_quien();
  new.ediciones     := old.ediciones + 1;
  if new.archivado and not old.archivado then new.archivado_en := now(); end if;
  if not new.archivado then new.archivado_en := null; end if;
  return new;
end;
$$;

revoke execute on function public.nodos_propias() from public, anon, authenticated;

-- Los resúmenes de esos nodos. security invoker: cada cuenta ve solo lo suyo y lo compartido con ella.
create or replace function public.resumenes_de(p_ids uuid[])
returns table (id uuid, resumen text, quien text, en timestamptz, viejo boolean)
language sql stable security invoker set search_path = '' as $$
  select n.id, n.resumen, n.resumen_quien, n.resumen_en, n.resumen_de is distinct from pg_catalog.md5(coalesce(n.contenido, ''))
  from public.nodos n where n.id = any (p_ids) and n.resumen is not null
$$;
revoke all on function public.resumenes_de(uuid[]) from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on function public.resumenes_de(uuid[]) from anon; end if;
end $$;
grant execute on function public.resumenes_de(uuid[]) to authenticated;

-- Deshacer, igual que en 0049, salvo que un resumen puesto después no cuenta como conflicto.
create or replace function public.deshacer(ids bigint[], forzar boolean default false) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  e public.historial;
  conflictos jsonb := '[]'::jsonb;
  saltados jsonb := '[]'::jsonb;
  hechos int := 0; n int;
  cols text; filtro text;
begin
  if ids is null or cardinality(ids) = 0 then return jsonb_build_object('ok', true, 'deshechos', 0); end if;
  if cardinality(ids) > 2000 then raise exception 'Son demasiados cambios de una vez (máximo 2000).'; end if;
  if (select count(*) from public.historial h where h.id = any (ids)) <> cardinality(ids) then
    raise exception 'Algún cambio no existe o no es tuyo.';
  end if;

  -- Conflictos: un cambio posterior a la misma fila que no se está deshaciendo.
  select coalesce(jsonb_agg(distinct jsonb_build_object('id', p.id, 'tabla', p.tabla, 'fila', p.fila,
                    'titulo', p.titulo, 'accion', p.accion, 'quien', p.quien, 'cuando', p.cuando)), '[]'::jsonb)
    into conflictos
    from public.historial h
    join public.historial p on p.tabla = h.tabla and p.fila = h.fila and p.owner_id = h.owner_id and p.id > h.id
   where h.id = any (ids) and not (p.id = any (ids))
     -- Ponerle después el resumen a una nota no impide deshacer lo que se le había editado antes.
     and not coalesce(p.tabla = 'nodos' and p.antes is not null and h.antes is not null and h.despues is not null
       and p.despues - array['resumen', 'resumen_quien', 'resumen_en', 'resumen_de'] = '{}'::jsonb
       and not h.antes ?| array['resumen', 'resumen_quien', 'resumen_en', 'resumen_de'], false);
  if jsonb_array_length(conflictos) > 0 and not forzar then
    return jsonb_build_object('ok', false, 'deshechos', 0, 'conflictos', conflictos,
      'mensaje', 'Alguien cambió esto después. Revisa la lista; para deshacer igual, pide forzar.');
  end if;

  -- Lo que tiene claves tapadas en lo que habría que devolver: se avisa (campos que no vuelven).
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'titulo', h.titulo, 'accion', h.accion, 'campos', to_jsonb(h.tapados), 'motivo', 'claves tapadas',
                    'devuelto', h.despues is null and forzar)), '[]'::jsonb)
    into saltados from public.historial h
   where h.id = any (ids) and h.antes is not null and exists (select 1 from unnest(h.tapados) t where h.antes ? t);

  -- 1) Volver a poner lo borrado.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.despues is null and h.antes is not null
              and (forzar or not exists (select 1 from unnest(h.tapados) t where h.antes ? t))
            order by (h.tabla = 'nodos') desc, h.id asc loop
    perform set_config('centro.deshace', e.id::text, true);
    select string_agg(format('%I', k), ', ') into cols
      from jsonb_object_keys(e.antes) k
     where exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = e.tabla
                     and c.column_name = k and c.is_generated = 'NEVER' and c.identity_generation is null);
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)
                    on conflict do nothing', e.tabla, cols, cols, e.tabla) using e.antes;
    get diagnostics n = row_count;
    if n > 0 then hechos := hechos + 1;
    else saltados := saltados || jsonb_build_object('id', e.id, 'titulo', e.titulo, 'accion', e.accion, 'motivo', 'ya existe');
    end if;
  end loop;

  -- 2) Revertir las ediciones.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.antes is not null and h.despues is not null
            order by h.id desc loop
    select string_agg(format('%I', k), ', ') into cols from jsonb_object_keys(e.antes) k where not (k = any (e.tapados));
    continue when cols is null;   -- solo cambiaron campos con claves tapadas
    perform set_config('centro.deshace', e.id::text, true);
    filtro := case when e.tabla = 'disposiciones' then 'owner_id = $3 and apartado = $2' else 'id = $2::uuid' end;
    execute format('update public.%I set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1)) where %s',
                   e.tabla, cols, cols, e.tabla, filtro) using e.antes, e.fila, e.owner_id;
    hechos := hechos + 1;
  end loop;

  -- 3) Borrar lo creado.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.antes is null and h.despues is not null
            order by h.id desc loop
    perform set_config('centro.deshace', e.id::text, true);
    filtro := case when e.tabla = 'disposiciones' then 'owner_id = $2 and apartado = $1' else 'id = $1::uuid' end;
    begin
      execute format('delete from public.%I where %s', e.tabla, filtro) using e.fila, e.owner_id;
      hechos := hechos + 1;
    exception when foreign_key_violation then
      -- Una carpeta creada que ya tiene cosas adentro: no se borra (se avisa).
      saltados := saltados || jsonb_build_object('id', e.id, 'titulo', e.titulo, 'accion', e.accion, 'motivo', 'tiene cosas adentro');
    end;
  end loop;

  perform set_config('centro.deshace', '', true);
  return jsonb_build_object('ok', true, 'deshechos', hechos, 'conflictos', conflictos, 'saltados', saltados);
end;
$$;
revoke execute on function public.deshacer(bigint[], boolean) from public, anon;
grant execute on function public.deshacer(bigint[], boolean) to authenticated;

notify pgrst, 'reload schema';
