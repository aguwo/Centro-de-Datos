-- Paso 133: limpieza del árbol nuevo.
--
-- Desde los pasos 131 y 132 la web, el conector, EV@ y el radar escriben padre_id directo. Lo que quedaba del
-- modelo viejo ya no sirve, y tenerlo a medias confunde (dos formas de decir lo mismo):
--   * el puente que copiaba las conexiones pertenece_a / trata_sobre a padre_id;
--   * las conexiones que repiten el árbol: todas las pertenece_a, y las trata_sobre hacia su propia carpeta;
--   * pertenece_a en las conexiones permitidas de cada tipo;
--   * tipos.nivel, que ahora es tipos.contiene.
-- Las conexiones no se borran: se cierran con fecha, como cuando las quitas a mano (quedan como historia).
-- Correr DESPUÉS de publicar las funciones del paso 132: el conector viejo todavía crea pertenece_a.

-- 1. Sin puente.
drop trigger conexiones_puente_padre on public.conexiones;
drop function public.puente_padre();
drop function public.padre_por_conexiones(uuid);

-- 2. Las conexiones que repiten el árbol se cierran.
update public.conexiones c set valido_hasta = now()
from public.nodos n
where c.valido_hasta is null and n.id = c.origen_id
  and (c.relacion = 'pertenece_a' or (c.relacion = 'trata_sobre' and c.destino_id = n.padre_id));

-- 3. pertenece_a ya no es una relación: estar dentro de algo es padre_id. La base lo rechaza con una pista.
create or replace function public.validar_conexion() returns trigger
language plpgsql as $$
begin
  if exists (
    select 1 from public.nodos n
    where n.id in (new.origen_id, new.destino_id) and n.owner_id <> new.owner_id
  ) then
    raise exception 'La conexión une nodos de otro usuario';
  end if;
  if new.relacion = 'pertenece_a' and new.valido_hasta is null then
    raise exception 'pertenece_a ya no existe: para poner algo dentro de una carpeta se cambia su padre_id (mover_nodos)';
  end if;
  return new;
end;
$$;

update public.tipos t set conexiones = coalesce(
  (select jsonb_agg(c) from jsonb_array_elements(t.conexiones) c where c->>'relacion' <> 'pertenece_a'), '[]'::jsonb)
where t.conexiones @> '[{"relacion":"pertenece_a"}]'::jsonb;

-- 4. nivel ya está en contiene. subcaja se queda: es solo cómo el mapa agrupa (ej. «Evaluaciones» de un ramo).
alter table public.tipos drop column nivel;
