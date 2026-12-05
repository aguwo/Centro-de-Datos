-- YA NO HACE FALTA PEGAR ESTE: el SQL 0039 (paso 157) hace todo lo de los hábitos de una vez.
-- Paso 151: un hábito puede pedir varios checks al día (ej. «Tomar agua», 8 vasos).
-- El tipo hábito gana «Veces al día» (número; vacío = 1), justo después de «Hora» (así se ve de entrada en el formulario).
-- Cada check es un registro (clase habito) como siempre: el hábito queda listo ese día al llegar a sus veces.
-- No cambia ningún hábito que ya exista. (Se puede pegar dos veces sin error.)

update public.tipos t
set propiedades = (
  select jsonb_agg(p order by array_position(array['dias', 'hora', 'veces', 'hasta'], p->>'clave') nulls last, i)
  from jsonb_array_elements(t.propiedades || '[{"clave":"veces","nombre":"Veces al día","tipo":"numero"}]'::jsonb) with ordinality as e(p, i))
where t.clave = 'habito' and not t.propiedades @> '[{"clave":"veces"}]'::jsonb;
