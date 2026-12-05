-- Paso 157: los hábitos iguales en todas las cuentas. UN SOLO SQL que deja todo al día (reemplaza pegar 0034, 0036, 0037 y 0038).
-- Por qué se veían distintos: cada cuenta usa la plantilla del tipo hábito, o su propia copia si alguna vez la cambió
-- (ej. con el agente). Los SQL de los pasos 146-151 no se habían pegado, así que la copia y la plantilla quedaron en
-- versiones distintas, y los hábitos guardados seguían con las horas escritas dentro de «Días».
-- Este SQL, para la plantilla Y para todas las copias, y para los hábitos de todas las cuentas:
--   1. Deja el «cuándo» del tipo hábito idéntico en todas: Días (botones), Hora, Veces al día y Hasta, en ese orden,
--      primero. Lo demás que tenga cada uno (Descripción, propiedades propias) queda igual, después.
--   2. Pasa a formato nuevo los hábitos guardados: la hora y la hora de término escritas en «Días» van a «Hora» y
--      «Hasta», y «Días» queda solo con los días.
--   3. Revisa al final que no quede nada distinto (si queda, avisa con un error y no cambia nada).
-- (Se puede pegar las veces que quieras: la segunda no cambia nada.)

begin;

-- 1. El tipo hábito: el «cuándo», igual en todas. Las cuatro van primero; el resto, como estaba.
with cuando(p, orden) as (values
  ('{"clave":"dias","nombre":"Días","tipo":"dias_semana"}'::jsonb, 1),
  ('{"clave":"hora","nombre":"Hora","tipo":"hora"}'::jsonb, 2),
  ('{"clave":"veces","nombre":"Veces al día","tipo":"numero"}'::jsonb, 3),
  ('{"clave":"hasta","nombre":"Hasta","tipo":"hora"}'::jsonb, 4))
update public.tipos t
set propiedades = (select jsonb_agg(p order by orden) from cuando)
  || coalesce((select jsonb_agg(p order by i) from jsonb_array_elements(t.propiedades) with ordinality as e(p, i)
               where p->>'clave' not in ('dias', 'hora', 'veces', 'hasta')), '[]'::jsonb)
where t.clave = 'habito';

-- 2. Los hábitos guardados, al formato nuevo.
--    a) «Hora» vacía y «Días» con una hora ("..., 8:00") → Hora "08:00".
update public.nodos n
set props = n.props || jsonb_build_object('hora', lpad(x.m[1], 2, '0') || ':' || x.m[2])
from (select n2.id, regexp_match(n2.props->>'dias', '(\d{1,2}):(\d{2})') as m
      from public.nodos n2 join public.tipos t on t.id = n2.tipo_id where t.clave = 'habito') x
where x.id = n.id and x.m is not null and coalesce(n.props->>'hora', '') = '';
--    b) «Hasta» vacía y «Días» con hora de término ("08:00 a 09:00") → Hasta "09:00".
update public.nodos n
set props = n.props || jsonb_build_object('hasta', lpad(x.m[1], 2, '0') || ':' || x.m[2])
from (select n2.id, regexp_match(n2.props->>'dias', '\d{1,2}:\d{2}\s*(?:a|-|–|hasta)\s*(\d{1,2}):(\d{2})') as m
      from public.nodos n2 join public.tipos t on t.id = n2.tipo_id where t.clave = 'habito') x
where x.id = n.id and x.m is not null and coalesce(n.props->>'hasta', '') = '';
--    c) «Días» sin horas ("Lunes y jueves, 08:00 a 09:00" → "Lunes y jueves"; si no queda nada, se borra: todos los días).
update public.nodos n
set props = case when x.d = '' then n.props - 'dias' else jsonb_set(n.props, '{dias}', to_jsonb(x.d)) end
from (select n2.id, btrim(regexp_replace(n2.props->>'dias', '[,\s]*\d{1,2}:\d{2}.*$', ''), ' ,') as d
      from public.nodos n2 join public.tipos t on t.id = n2.tipo_id
      where t.clave = 'habito' and n2.props->>'dias' ~ '\d{1,2}:\d{2}') x
where x.id = n.id;
--    d) «Veces al día» escrita como texto ("8") → número 8; vacía o rara → se borra (= 1).
update public.nodos n
set props = case when n.props->>'veces' ~ '^\s*\d+\s*$' and (n.props->>'veces')::int > 1
                 then jsonb_set(n.props, '{veces}', to_jsonb((n.props->>'veces')::int)) else n.props - 'veces' end
from public.tipos t
where t.id = n.tipo_id and t.clave = 'habito' and n.props ? 'veces' and jsonb_typeof(n.props->'veces') <> 'number';

-- 3. Revisión: todas las versiones del tipo hábito empiezan igual, y ningún hábito trae horas en «Días».
do $$
begin
  if (select count(distinct (select jsonb_agg(p order by i) from jsonb_array_elements(propiedades) with ordinality as e(p, i) where i <= 4))
      from public.tipos where clave = 'habito') > 1 then
    raise exception 'El tipo hábito sigue distinto entre cuentas';
  end if;
  if exists (select 1 from public.nodos n join public.tipos t on t.id = n.tipo_id
             where t.clave = 'habito' and n.props->>'dias' ~ '\d{1,2}:\d{2}') then
    raise exception 'Quedan hábitos con horas dentro de «Días»';
  end if;
end $$;

commit;
