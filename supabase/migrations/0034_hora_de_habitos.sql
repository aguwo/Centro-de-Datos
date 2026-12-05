-- Paso 146: los hábitos tienen su hora, y sus días se eligen con botones.
-- Antes la hora iba escrita dentro de «Días» (ej. "Lunes, miércoles y viernes, 08:00"). Ahora el hábito tiene
-- un campo «Hora» aparte, con su selector de hora en el formulario. Se guarda como texto "HH:MM" (ej. "08:00").
-- La web ordena los hábitos del día por esa hora y la muestra al lado del nombre.
-- Los hábitos que ya traían una hora en «Días» la pasan a «Hora» (el texto de «Días» queda igual).
-- «Días» pasa a ser del tipo dias_semana: en el formulario son botones L M M J V S D. Se sigue guardando como
-- texto ("Lunes, miércoles y viernes"), así que los hábitos que ya existen no cambian.
-- (Se puede pegar dos veces sin error.)

-- 1. El tipo hábito (la plantilla y tu copia) gana «Hora», justo después de «Días».
update public.tipos
set propiedades = jsonb_insert(propiedades,
  array[(select i - 1 from jsonb_array_elements(propiedades) with ordinality as e(p, i) where p->>'clave' = 'dias')::text],
  '{"clave":"hora","nombre":"Hora","tipo":"hora"}', true)   -- true = queda justo después de "Días"
where clave = 'habito'
  and propiedades @> '[{"clave":"dias"}]'::jsonb
  and not propiedades @> '[{"clave":"hora"}]'::jsonb;

-- Por si algún tipo hábito no tiene «Días»: «Hora» va al final.
update public.tipos
set propiedades = propiedades || '[{"clave":"hora","nombre":"Hora","tipo":"hora"}]'::jsonb
where clave = 'habito'
  and not propiedades @> '[{"clave":"hora"}]'::jsonb;

-- 2. La hora que venía escrita en «Días» (la primera, ej. "8:00" → "08:00") pasa a «Hora».
update public.nodos n
set props = n.props || jsonb_build_object('hora',
  lpad((regexp_match(n.props->>'dias', '(\d{1,2}):(\d{2})'))[1], 2, '0') || ':' || (regexp_match(n.props->>'dias', '(\d{1,2}):(\d{2})'))[2])
from public.tipos t
where t.id = n.tipo_id and t.clave = 'habito'
  and n.props->>'dias' ~ '\d{1,2}:\d{2}'
  and coalesce(n.props->>'hora', '') = '';

-- 3. «Días» del hábito se elige con botones (L M M J V S D) en vez de escribirse.
update public.tipos t
set propiedades = (
  select jsonb_agg(case when p->>'clave' = 'dias' then jsonb_set(p, '{tipo}', '"dias_semana"') else p end order by i)
  from jsonb_array_elements(t.propiedades) with ordinality as e(p, i))
where t.clave = 'habito'
  and t.propiedades @> '[{"clave":"dias","tipo":"texto"}]'::jsonb;
