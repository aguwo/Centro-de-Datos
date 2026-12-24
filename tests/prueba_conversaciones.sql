-- Paso 335: las conversaciones son solo del dueño del servidor, y se buscan sin ver las ajenas.
-- Se corre con tests/probar_bd.sh (el usuario 1 es dueño del servidor; el 2, otra cuenta cualquiera).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare c uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; n int; begin
  insert into conversaciones (id, sesion, titulo) values (c, 'web.prueba', 'Una prueba');
  insert into conversacion_mensajes (id, conversacion, orden, quien, texto)
    values (c, c, 0, 'yo', 'Revisemos los permisos del firewall'), (gen_random_uuid(), c, 10, 'claude', 'Listo, los permisos quedaron igual');
  select count(*) into n from buscar_conversaciones('permiso');
  assert n = 1, 'debería salir una vez por conversación';
  assert (select orden from buscar_conversaciones('permisos')) = 10, 'el acierto más nuevo';
  assert (select sesion from buscar_conversaciones('firewall')) = 'web.prueba', 'con su sesión';
  assert (select count(*) from buscar_conversaciones('zanahoria')) = 0, 'sin aciertos';
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from conversaciones) = 0 and (select count(*) from conversacion_mensajes) = 0, 'otra cuenta no las ve';
  assert (select count(*) from buscar_conversaciones('permisos')) = 0, 'ni las encuentra';
  begin insert into conversaciones (id) values (gen_random_uuid()); raise exception 'otra cuenta guardó una conversación';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then
    assert not has_table_privilege('anon', 'public.conversaciones', 'select'), 'anon no lee';
    assert not has_function_privilege('anon', 'public.buscar_conversaciones(text, integer)', 'execute'), 'anon no busca';
  end if;
end $$;
delete from conversaciones;
