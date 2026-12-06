-- YA NO HACE FALTA PEGAR ESTE: el SQL 0040 (paso 157) hace todo lo de los hábitos de una vez.
-- Paso 150: el «cuándo» de un hábito queda en tres campos limpios, uno por cosa.
--   Días   qué días toca, con botones L M M J V S D (tipo dias_semana; se guarda como texto, "Lunes y jueves")
--   Hora   a qué hora empieza, "08:00" (paso 146)
--   Hasta  a qué hora termina, "09:00" (nuevo, opcional; sin él, en el calendario dura 45 minutos)
-- Antes las horas iban escritas dentro de «Días» ("Lunes y jueves, 08:00 a 09:00") y la web las buscaba ahí.
-- Ahora «Días» queda solo con los días: la hora de término pasa a «Hasta» y las horas se borran del texto.
-- Incluye lo del SQL 0036 (por si no se pegó). Los tres van primero en el formulario, antes de la descripción.
-- (Se puede pegar dos veces sin error.)

-- 1. El tipo hábito (la plantilla y tu copia): «Días» con botones y «Hasta» después de «Hora».
update public.tipos
set propiedades = propiedades || '[{"clave":"hasta","nombre":"Hasta","tipo":"hora"}]'::jsonb
where clave = 'habito' and not propiedades @> '[{"clave":"hasta"}]'::jsonb;

update public.tipos t
set propiedades = (
  select jsonb_agg(
    case when p->>'clave' = 'dias' then p || '{"tipo":"dias_semana","nombre":"Días"}'::jsonb else p end
    order by array_position(array['dias', 'hora', 'hasta'], p->>'clave') nulls last, i)
  from jsonb_array_elements(t.propiedades) with ordinality as e(p, i))
where t.clave = 'habito';

-- 2. La hora de término escrita en «Días» ("08:00 a 09:00" → "09:00") pasa a «Hasta».
update public.nodos n
set props = n.props || jsonb_build_object('hasta', lpad(x.m[1], 2, '0') || ':' || x.m[2])
from (select n2.id, regexp_match(n2.props->>'dias', '\d{1,2}:\d{2}\s*(?:a|-|–|hasta)\s*(\d{1,2}):(\d{2})') as m
      from public.nodos n2 join public.tipos t on t.id = n2.tipo_id where t.clave = 'habito') x
where x.id = n.id and x.m is not null and coalesce(n.props->>'hasta', '') = '';

-- 3. «Días» sin horas: "Lunes y jueves, 08:00 a 09:00" → "Lunes y jueves" (si no queda nada, se borra: todos los días).
update public.nodos n
set props = case when x.d = '' then n.props - 'dias' else jsonb_set(n.props, '{dias}', to_jsonb(x.d)) end
from (select n2.id, btrim(regexp_replace(n2.props->>'dias', '[,\s]*\d{1,2}:\d{2}.*$', ''), ' ,') as d
      from public.nodos n2 join public.tipos t on t.id = n2.tipo_id
      where t.clave = 'habito' and n2.props->>'dias' ~ '\d{1,2}:\d{2}') x
where x.id = n.id;
