-- Paso 139: el buzón de Martita. Se corre con tests/probar_bd.sh (después de prueba_seguridad.sql).
grant select, insert, update, delete on public.martita_mensajes to authenticated;
-- Paso 143: el usuario 1 es el dueño del servidor (el 2 no; ver prueba_dueno_servidor.sql).
insert into public.servidor_duenos (usuario) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into martita_mensajes (canal, autor, texto) values ('consola', 'agustin', 'hola Martita');
insert into martita_mensajes (canal, autor, texto, id_externo) values ('whatsapp', 'agustin', '¿qué tengo hoy?', 'wa-1');
do $$
declare m martita_mensajes; n int;
begin
  -- Toma el más antiguo y no lo vuelve a entregar mientras está en curso.
  select * into m from martita_tomar();
  assert m.texto = 'hola Martita' and m.estado = 'procesando' and m.intentos = 1, 'debería tomar el más antiguo';
  select * into m from martita_tomar();
  assert m.texto = '¿qué tengo hoy?', 'el segundo llamado debería tomar el siguiente';
  select count(*) into n from martita_tomar(); assert n = 0, 'no debería quedar nada por tomar';
  -- Respuesta de Martita: nace «lista»; no puede nacer «pendiente».
  insert into martita_mensajes (canal, autor, texto, responde_a)
    select 'consola', 'martita', 'hola Agustín', id from martita_mensajes where texto = 'hola Martita';
  update martita_mensajes set estado = 'listo' where texto = 'hola Martita';
  assert (select estado from martita_mensajes where texto = 'hola Agustín') = 'listo', 'lo de Martita debería nacer listo';
  begin
    update martita_mensajes set estado = 'pendiente' where texto = 'hola Agustín';
    raise exception 'un mensaje de Martita no debería poder quedar pendiente';
  exception when check_violation then null;
  end;
  -- El mismo mensaje de WhatsApp no entra dos veces.
  begin
    insert into martita_mensajes (canal, autor, texto, id_externo) values ('whatsapp', 'agustin', 'repetido', 'wa-1');
    raise exception 'un mensaje de WhatsApp repetido no debería entrar';
  exception when unique_violation then null;
  end;
  -- Uno que se quedó pegado (servidor caído) se rescata; tras 3 intentos se rinde.
  update martita_mensajes set tomado = now() - interval '10 minutes' where texto = '¿qué tengo hoy?';
  select * into m from martita_tomar(); assert m.intentos = 2, 'debería rescatar el pegado';
  update martita_mensajes set tomado = now() - interval '10 minutes', intentos = 3 where texto = '¿qué tengo hoy?';
  select count(*) into n from martita_tomar(); assert n = 0, 'con 3 intentos ya no se toma';
  assert martita_rendirse() = 1, 'debería marcar 1 como error';
  assert (select estado from martita_mensajes where texto = '¿qué tengo hoy?') = 'error';
end $$;

-- Otro usuario no ve ni toma lo ajeno.
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  select count(*) into n from martita_mensajes; assert n = 0, 'usuario 2 no debería ver mensajes ajenos';
  update martita_mensajes set estado = 'pendiente', intentos = 0;
  set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
  assert (select estado from martita_mensajes where texto = '¿qué tengo hoy?') = 'error', 'usuario 2 no debería poder tocar mensajes ajenos';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  select count(*) into n from martita_tomar(); assert n = 0, 'usuario 2 no debería tomar mensajes ajenos';
  begin
    insert into martita_mensajes (owner_id, canal, autor, texto) values ('11111111-1111-1111-1111-111111111111', 'web', 'agustin', 'intruso');
    raise exception 'RLS permitió escribirle a la Martita de otro';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
-- Paso 270: entra por Instagram, y un aviso repetido de Meta no se guarda dos veces.
do $$ begin
  insert into martita_mensajes (owner_id, canal, autor, texto, id_externo) values ('11111111-1111-1111-1111-111111111111', 'instagram', 'agustin', 'por instagram', 'mid-1');
  begin
    insert into martita_mensajes (owner_id, canal, autor, texto, id_externo) values ('11111111-1111-1111-1111-111111111111', 'instagram', 'agustin', 'por instagram', 'mid-1');
    raise exception 'se guardó dos veces el mismo aviso';
  exception when unique_violation then null;
  end;
  delete from martita_mensajes where id_externo = 'mid-1';
end $$;
do $$ begin
  assert exists (select from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'martita_mensajes'),
    'martita_mensajes debería estar en tiempo real';
end $$;
\echo 'PRUEBAS DE MARTITA PASARON'
