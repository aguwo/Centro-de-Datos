-- Paso 261: dos propiedades del Ramo: «Profesor» y «Asistencia mínima» (en %).
-- Antes el profesor y la asistencia mínima solo salían leyendo el texto del syllabus (la Universidad de antes). Ahora son
-- propiedades como las demás: se ven y se cambian en la ficha, y el resumen de asistencia usa la mínima de cada ramo
-- (depende del ramo y de su syllabus; sin ella, 75 %).
-- Los resúmenes (nota, asistencia, próxima evaluación) no llevan SQL: se calculan al dibujar (docs/js/resumen.js).
--
-- 1. El tipo Ramo (la plantilla de todas las cuentas, y la copia de quien la tenga) trae las dos propiedades.
-- 2. Cada ramo que las dice en su syllabus («Profesora S1: Ana Pérez (…)», «Asistencia mínima: 80%») las trae ya escritas.
--    Solo donde la propiedad no está: lo que ya escribiste no se toca.
-- (Se puede pegar las veces que quieras.)

begin;

update public.tipos
set propiedades = propiedades || '[{"clave":"profesor","nombre":"Profesor","tipo":"texto"}]'::jsonb
where clave = 'ramo' and not propiedades @> '[{"clave":"profesor"}]'::jsonb;

update public.tipos
set propiedades = propiedades || '[{"clave":"asistencia_minima","nombre":"Asistencia mínima (%)","tipo":"numero"}]'::jsonb
where clave = 'ramo' and not propiedades @> '[{"clave":"asistencia_minima"}]'::jsonb;

-- Las mismas lecturas del syllabus que hacía universidad.js (profeDe y minimoDe).
update public.nodos n
set props = n.props || jsonb_build_object('profesor', btrim((regexp_match(n.contenido, '^Profesora?(?:\s+S\d)?:\s*([^(\n]+)', 'n'))[1]))
from public.tipos t
where t.id = n.tipo_id and t.clave = 'ramo'
  and not n.props ? 'profesor'
  and btrim(coalesce((regexp_match(n.contenido, '^Profesora?(?:\s+S\d)?:\s*([^(\n]+)', 'n'))[1], '')) <> '';

update public.nodos n
set props = n.props || jsonb_build_object('asistencia_minima', ((regexp_match(n.contenido, 'asistencia m[ií]nima:\s*(\d+)\s*%', 'i'))[1])::numeric)
from public.tipos t
where t.id = n.tipo_id and t.clave = 'ramo'
  and not n.props ? 'asistencia_minima'
  and n.contenido ~* 'asistencia m[ií]nima:\s*\d+\s*%'
  and ((regexp_match(n.contenido, 'asistencia m[ií]nima:\s*(\d+)\s*%', 'i'))[1])::numeric between 1 and 100; -- «800%» es un error de tipeo

commit;
