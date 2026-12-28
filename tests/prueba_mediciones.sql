-- Paso 366: solo el dueño del servidor, desde la web, anota mediciones; y ahí no cabe ningún texto.
-- Se corre con tests/probar_bd.sh (el usuario 1 es dueño del servidor; el 2, otra cuenta cualquiera).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  insert into mediciones (dia, version, aparato, equipo, metrica, n, suma, tramos) values ('2026-12-28', '0.13.122', 'pc', gen_random_uuid(), 'clic', 3, 300, '{3,0,0,0,0,0,0}');
  update mediciones set n = 4;
  assert (select n from mediciones) = 4, 'se suma encima';
  begin insert into mediciones (dia, version, aparato, equipo, metrica, n, suma) values ('2026-12-28', '0.13.122', 'pc', gen_random_uuid(), 'mi nota secreta', 1, 1); raise exception 'entró un texto como medida';
  exception when check_violation then null; end;
  begin insert into mediciones (dia, version, aparato, equipo, metrica, n, suma) values ('2026-12-28', 'un título', 'pc', gen_random_uuid(), 'clic', 1, 1); raise exception 'entró un texto como versión';
  exception when check_violation then null; end;
  begin insert into mediciones (dia, version, aparato, equipo, metrica, n, suma) values ('2026-12-28', '0.13.122', 'mi casa', gen_random_uuid(), 'clic', 1, 1); raise exception 'entró un texto como aparato';
  exception when check_violation then null; end;
end $$;
-- El servidor entra con enlace de correo: las lee (revisión semanal), pero no anota ni cambia ni borra.
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  assert (select count(*) from mediciones) = 1, 'el servidor las lee';
  update mediciones set n = 9;
  delete from mediciones;
  assert (select n from mediciones) = 4, 'sin la web no se cambian ni borran';
  begin insert into mediciones (dia, version, aparato, equipo, metrica, n, suma) values ('2026-12-28', '0.13.122', 'pc', gen_random_uuid(), 'clic', 1, 1); raise exception 'entró sin la web';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin
  assert (select count(*) from mediciones) = 0, 'una IA conectada no las ve';
end $$;
reset request.jwt.claims;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  assert (select count(*) from mediciones) = 0, 'otra cuenta no las ve';
  begin insert into mediciones (dia, version, aparato, equipo, metrica, n, suma) values ('2026-12-28', '0.13.122', 'pc', gen_random_uuid(), 'clic', 1, 1); raise exception 'una cuenta que no es dueña anotó';
  exception when insufficient_privilege then null; end;
end $$;
reset request.jwt.claims;
reset role;
