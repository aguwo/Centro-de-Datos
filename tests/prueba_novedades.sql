-- Paso 212: las novedades. Las publicadas las leen todas las cuentas; solo la dueña del servidor escribe y ve borradores.
-- Se corre con tests/probar_bd.sh después de prueba_dueno_servidor.sql (el usuario 1 es dueño; el 2, otra cuenta).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  insert into novedades (version, titulo, texto, importancia, publicada) values ('9.0.0', 'Borrador', 'todavía no', 'destacada', false);
  insert into novedades (version, titulo, importancia, publicada, foto) values ('9.0.1', 'Publicada', 'destacada', true, 'novedades/v9.png');
  update novedades set texto = 'con texto' where version = '9.0.1';
  assert (select count(*) from novedades where version like '9.%') = 2, 'la dueña debería ver también su borrador';
  -- Una foto de afuera o que sale de la web no se acepta.
  begin insert into novedades (version, titulo, foto) values ('9.0.2', 'x', 'https://otro.sitio/espia.png');
    raise exception 'aceptó una foto de afuera';
  exception when check_violation then null; end;
  begin insert into novedades (version, titulo, foto) values ('9.0.2', 'x', 'novedades/../../x.png');
    raise exception 'aceptó una foto con ..';
  exception when check_violation then null; end;
  begin insert into novedades (version, titulo) values ('v9', 'x'); raise exception 'aceptó una versión mal escrita';
  exception when check_violation then null; end;
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  assert (select count(*) from novedades where version = '9.0.1') = 1, 'otra cuenta debería ver lo publicado';
  assert (select count(*) from novedades where version = '9.0.0') = 0, 'otra cuenta no debería ver borradores';
  begin insert into novedades (version, titulo, publicada) values ('9.9.9', 'Falsa', true);
    raise exception 'otra cuenta escribió una novedad';
  exception when insufficient_privilege then null; end;
  update novedades set titulo = 'cambiada' where version = '9.0.1';
  get diagnostics n = row_count; assert n = 0, 'otra cuenta cambió una novedad';
  delete from novedades where version = '9.0.1';
  get diagnostics n = row_count; assert n = 0, 'otra cuenta borró una novedad';
  -- Lo que ya vio lo guarda en sus preferencias.
  insert into preferencias (clave, valor) values ('novedades', '{"vista": "9.0.1"}');
end $$;
reset role;
delete from novedades where version like '9.%';
\echo 'PRUEBAS DE NOVEDADES PASARON'
