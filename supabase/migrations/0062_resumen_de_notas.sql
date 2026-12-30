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

notify pgrst, 'reload schema';
