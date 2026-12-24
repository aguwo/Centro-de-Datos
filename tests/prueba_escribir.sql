-- Paso 337: solo el dueño del servidor, desde la web (no una IA conectada), puede escribirles a las sesiones.
-- Se corre con tests/probar_bd.sh (el usuario 1 es dueño del servidor; el 2, otra cuenta cualquiera).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  insert into conversacion_ordenes (sesion, tipo, texto) values ('web.prueba', 'mensaje', 'sigue');
  insert into conversacion_sesiones (sesion) values ('web.prueba');
  begin insert into conversacion_ordenes (sesion, tipo) values ('web.prueba', 'comando'); raise exception 'entró un tipo que no existe';
  exception when check_violation then null; end;
end $$;

set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin
  assert (select count(*) from conversacion_ordenes) = 0, 'una IA conectada no las ve';
  begin insert into conversacion_ordenes (sesion, tipo) values ('web.prueba', 'mensaje'); raise exception 'una IA conectada escribió';
  exception when insufficient_privilege then null; end;
end $$;
reset request.jwt.claims;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from conversacion_ordenes) = 0 and (select count(*) from conversacion_sesiones) = 0, 'otra cuenta no las ve';
  begin insert into conversacion_ordenes (sesion, tipo) values ('web.prueba', 'mensaje'); raise exception 'otra cuenta escribió';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
delete from conversacion_ordenes;
delete from conversacion_sesiones;
