-- Paso 261: el SQL 0047 (profesor y asistencia mínima del Ramo) pone las dos propiedades en el tipo y las trae del syllabus
-- sin pisar lo que ya estaba escrito, y se puede pegar dos veces. Se corre con tests/probar_bd.sh, ya con todas las migraciones.
insert into auth.users values ('33333333-3333-3333-3333-333333333333') on conflict do nothing;
insert into nodos (owner_id, tipo_id, titulo, contenido)
  select '33333333-3333-3333-3333-333333333333', id, 'Con syllabus',
    E'Profesora S1: Ana Pérez (ana@u.cl)\nAsistencia mínima: 80%\nEvaluaciones: tres.' from tipos where clave = 'ramo' and owner_id is null;
insert into nodos (owner_id, tipo_id, titulo, contenido, props)
  select '33333333-3333-3333-3333-333333333333', id, 'Ya escrito', E'Profesor: Otro\nasistencia mínima: 60 %', '{"profesor":"Yo","asistencia_minima":70}'::jsonb
  from tipos where clave = 'ramo' and owner_id is null;
insert into nodos (owner_id, tipo_id, titulo, contenido)
  select '33333333-3333-3333-3333-333333333333', id, 'Sin nada', 'Un syllabus que no dice nada' from tipos where clave = 'ramo' and owner_id is null;

\i supabase/migrations/0047_ramo_profesor_asistencia.sql
\i supabase/migrations/0047_ramo_profesor_asistencia.sql

do $$ declare p jsonb; begin
  select propiedades into p from tipos where clave = 'ramo' and owner_id is null;
  assert p @> '[{"clave":"profesor","tipo":"texto"}]'::jsonb, 'el Ramo debería tener Profesor';
  assert p @> '[{"clave":"asistencia_minima","tipo":"numero"}]'::jsonb, 'el Ramo debería tener Asistencia mínima';
  assert (select count(*) from jsonb_array_elements(p) x where x->>'clave' = 'profesor') = 1, 'Profesor no debería repetirse al pegar dos veces';
  assert (select count(*) from jsonb_array_elements(p) x where x->>'clave' = 'asistencia_minima') = 1, 'Asistencia mínima no debería repetirse';
  assert (select props->>'profesor' from nodos where titulo = 'Con syllabus') = 'Ana Pérez', 'el profesor debería salir del syllabus';
  assert (select (props->>'asistencia_minima')::int from nodos where titulo = 'Con syllabus') = 80, 'la asistencia mínima debería salir del syllabus';
  assert (select props->>'profesor' from nodos where titulo = 'Ya escrito') = 'Yo', 'no debería pisar el profesor ya escrito';
  assert (select (props->>'asistencia_minima')::int from nodos where titulo = 'Ya escrito') = 70, 'no debería pisar la asistencia mínima ya escrita';
  assert (select props from nodos where titulo = 'Sin nada') = '{}'::jsonb, 'un syllabus que no dice nada no debería poner nada';
end $$;
\echo PRUEBAS DEL RAMO PASARON
