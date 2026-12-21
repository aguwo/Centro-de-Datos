-- Paso 285: la bóveda cifrada. Cada cuenta ve y cambia solo lo suyo; nada de esto entra al historial.
-- Se corre con tests/probar_bd.sh (el usuario 1 es dueño del servidor; el 2, otra cuenta: ni la dueña ve la bóveda de otra).
set role authenticated;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; c uuid; b64 text := 'QUJDREVGR0hJSktMTU5PUA=='; begin
  insert into boveda (sal, vueltas, iv, llave, rec_sal, rec_vueltas, rec_iv, rec_llave)
    values (b64, 600000, b64, repeat('QUJD', 12), b64, 600000, b64, repeat('QUJD', 12));
  insert into boveda_claves (nombre, para_que, vence, iv, valor) values ('GitHub', 'Subir código', '2027-01-30', b64, repeat('QUJD', 8)) returning id into c;
  assert (select count(*) from boveda) = 1 and (select count(*) from boveda_claves) = 1, 'la cuenta debería ver lo suyo';
  -- Una sola bóveda por cuenta.
  begin insert into boveda (sal, vueltas, iv, llave, rec_sal, rec_vueltas, rec_iv, rec_llave)
    values (b64, 600000, b64, repeat('QUJD', 12), b64, 600000, b64, repeat('QUJD', 12)); raise exception 'dos bóvedas';
  exception when unique_violation then null; end;
  -- Pocas vueltas, texto que no es base64 o un nombre vacío, no.
  begin insert into boveda (owner_id, sal, vueltas, iv, llave, rec_sal, rec_vueltas, rec_iv, rec_llave)
    values (gen_random_uuid(), b64, 1000, b64, repeat('QUJD', 12), b64, 600000, b64, repeat('QUJD', 12)); raise exception 'aceptó pocas vueltas';
  exception when check_violation or foreign_key_violation or insufficient_privilege then null; end;
  begin insert into boveda_claves (nombre, iv, valor) values ('x', b64, 'esto no es base64!'); raise exception 'aceptó un valor en claro';
  exception when check_violation then null; end;
  begin insert into boveda_claves (nombre, iv, valor) values ('  ', b64, repeat('QUJD', 8)); raise exception 'aceptó un nombre vacío';
  exception when check_violation then null; end;
  -- No pone claves a nombre de otra cuenta.
  begin insert into boveda_claves (owner_id, nombre, iv, valor) values ('11111111-1111-1111-1111-111111111111', 'x', b64, repeat('QUJD', 8));
    raise exception 'puso una clave a nombre de otra cuenta';
  exception when insufficient_privilege then null; end;
  update boveda_claves set nombre = 'GitHub 2' where id = c;
  assert (select nombre from boveda_claves where id = c) = 'GitHub 2', 'debería poder cambiar lo suyo';
end $$;

-- La dueña del servidor NO ve la bóveda de otra cuenta, ni la cambia ni la borra.
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  assert (select count(*) from boveda) = 0, 'la dueña del servidor vio la bóveda de otra cuenta';
  assert (select count(*) from boveda_claves) = 0, 'la dueña del servidor vio las claves de otra cuenta';
  update boveda_claves set nombre = 'robada'; get diagnostics n = row_count; assert n = 0, 'cambió claves ajenas';
  update boveda set rec_llave = repeat('QUJD', 12); get diagnostics n = row_count; assert n = 0, 'cambió la bóveda ajena';
  delete from boveda_claves; get diagnostics n = row_count; assert n = 0, 'borró claves ajenas';
  delete from boveda; get diagnostics n = row_count; assert n = 0, 'borró la bóveda ajena';
end $$;

-- Sin sesión no se ve nada; y lo de la cuenta 2 sigue intacto.
reset role; set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin assert (select count(*) from boveda_claves) = 0, 'una cuenta nueva vio claves'; end $$;
reset role;
do $$ begin
  assert (select count(*) from boveda_claves where nombre = 'GitHub 2') = 1, 'las claves de la cuenta 2 cambiaron';
  -- Nada de esto entra al historial.
  assert (select count(*) from historial where tabla like 'boveda%') = 0, 'la bóveda entró al historial';
  assert (select count(*) from pg_trigger where tgrelid in ('public.boveda'::regclass, 'public.boveda_claves'::regclass) and tgname like '%historial%') = 0, 'la bóveda tiene un disparador de historial';
end $$;
