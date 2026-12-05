-- Paso 143: el servidor y Martita son solo del dueño del servidor. Se corre con tests/probar_bd.sh, al final
-- (después de pegar de nuevo el SQL 0033). El usuario 1 es dueño (prueba_martita.sql); el 2 es otra cuenta cualquiera.
grant select, insert, update, delete on public.servidor_estado, public.servidor_muestras, public.servidor_pedidos to authenticated;
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert public.es_dueno_del_servidor(), 'el usuario 1 debería ser dueño del servidor';
  -- El dueño sigue usando todo como antes: el panel, los archivos, Martita y su voz.
  insert into servidor_estado (datos) values ('{"cpu": 3}');
  insert into servidor_muestras (cpu) values (3);
  insert into servidor_pedidos (tipo) values ('raices');
  assert (select count(*) from martita_mensajes) > 0, 'el dueño debería seguir viendo sus mensajes';
  assert (select count(*) from storage.objects where bucket_id = 'martita-voz') > 0, 'el dueño debería ver su audio';
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$
declare t text; n int;
begin
  assert not public.es_dueno_del_servidor(), 'el usuario 2 no debería ser dueño del servidor';
  -- No ve quién es dueño, ni puede hacerse dueño.
  begin
    perform 1 from public.servidor_duenos;
    raise exception 'otra cuenta no debería poder leer servidor_duenos';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.servidor_duenos (usuario) values ('22222222-2222-2222-2222-222222222222');
    raise exception 'otra cuenta no debería poder hacerse dueña del servidor';
  exception when insufficient_privilege then null;
  end;
  -- No ve nada del dueño...
  foreach t in array array['servidor_estado', 'servidor_muestras', 'servidor_pedidos', 'martita_mensajes', 'martita_voz'] loop
    execute format('select count(*) from public.%I', t) into n;
    assert n = 0, format('otra cuenta no debería ver filas de %s', t);
  end loop;
  select count(*) into n from storage.objects where bucket_id = 'martita-voz'; assert n = 0, 'otra cuenta no debería ver audios';
  -- ...y tampoco puede usar estas tablas para lo suyo: ni un panel propio, ni pedirle archivos, ni hablarle a Martita.
  begin insert into servidor_estado (datos) values ('{}'); raise exception 'otra cuenta escribió en servidor_estado';
  exception when insufficient_privilege then null; end;
  begin insert into servidor_muestras (cpu) values (1); raise exception 'otra cuenta escribió en servidor_muestras';
  exception when insufficient_privilege then null; end;
  begin insert into servidor_pedidos (tipo, ruta) values ('archivo', '/srv/servidor/CLAUDE.md'); raise exception 'otra cuenta pidió un archivo del servidor';
  exception when insufficient_privilege then null; end;
  begin insert into martita_mensajes (canal, autor, texto) values ('web', 'agustin', 'hola'); raise exception 'otra cuenta le escribió a Martita';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('martita-voz', '22222222-2222-2222-2222-222222222222/x.mp3');
    raise exception 'otra cuenta subió un audio de Martita';
  exception when insufficient_privilege then null; end;
  select count(*) into n from martita_tomar(); assert n = 0, 'otra cuenta no debería tomar mensajes';
  -- Su centro de datos sí es suyo, como siempre.
  insert into nodos (tipo_id, titulo) select id, 'Mi nota' from tipos where clave = 'nota' and owner_id is null limit 1;
  assert (select count(*) from nodos where titulo = 'Mi nota') = 1, 'otra cuenta debería poder usar su propio centro de datos';
end $$;
reset role;
\echo 'PRUEBAS DEL DUEÑO DEL SERVIDOR PASARON'
