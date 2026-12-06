-- YA NO HACE FALTA PEGAR ESTE: el SQL 0040 (paso 157) hace todo lo de los hábitos de una vez.
-- Paso 148: los días de un hábito se eligen con botones (L M M J V S D) en vez de escribirse.
-- «Días» pasa a ser del tipo dias_semana. Se sigue guardando como el mismo texto de antes
-- ("Lunes, miércoles y viernes"; los siete = "Todos los días"; ninguno = nada, todos los días),
-- así que los hábitos que ya existen no cambian y el agente lo lee igual.
-- (Se puede pegar dos veces sin error.)

update public.tipos t
set propiedades = (
  select jsonb_agg(case when p->>'clave' = 'dias' then jsonb_set(p, '{tipo}', '"dias_semana"') else p end order by i)
  from jsonb_array_elements(t.propiedades) with ordinality as e(p, i))
where t.clave = 'habito'
  and t.propiedades @> '[{"clave":"dias","tipo":"texto"}]'::jsonb;
