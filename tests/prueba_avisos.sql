-- Paso 359: solo el dueño del servidor, desde la web (no una IA conectada ni Martita), suscribe un aparato a los avisos.
-- Se corre con tests/probar_bd.sh (el usuario 1 es dueño del servidor; el 2, otra cuenta cualquiera).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  begin insert into avisos_suscripciones (destino, p256dh, auth) values ('https://fcm.googleapis.com/a', 'p', 'a'); raise exception 'una sesión de enlace (Martita) se suscribió';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  insert into avisos_suscripciones (destino, p256dh, auth) values ('https://fcm.googleapis.com/a', 'p', 'a');
  insert into avisos_suscripciones (destino, p256dh, auth) values ('https://fcm.googleapis.com/a', 'q', 'b')
    on conflict (owner_id, destino) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  begin insert into avisos_suscripciones (destino, p256dh, auth) values ('http://otro', 'p', 'a'); raise exception 'entró una dirección sin https';
  exception when check_violation then null; end;
end $$;
-- El servidor entra con enlace de correo: la lee y bota las que ya no existen, pero no la cambia.
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  assert (select p256dh from avisos_suscripciones) = 'q', 'el servidor la lee';
  update avisos_suscripciones set destino = 'https://malo.cl/x';
  assert (select destino from avisos_suscripciones) = 'https://fcm.googleapis.com/a', 'sin la web no se cambia';
end $$;

set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin
  assert (select count(*) from avisos_suscripciones) = 0, 'una IA conectada no las ve';
  begin insert into avisos_suscripciones (destino, p256dh, auth) values ('https://fcm.googleapis.com/b', 'p', 'a'); raise exception 'una IA conectada se suscribió';
  exception when insufficient_privilege then null; end;
end $$;
reset request.jwt.claims;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from avisos_suscripciones) = 0, 'otra cuenta no las ve';
end $$;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  delete from avisos_suscripciones;
  assert (select count(*) from avisos_suscripciones) = 0;
end $$;
reset request.jwt.claims;
reset role;
