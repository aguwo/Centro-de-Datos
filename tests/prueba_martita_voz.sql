-- Paso 141: la voz de Martita en la web. Se corre con tests/probar_bd.sh (después de prueba_martita.sql).
grant select, insert, update, delete on public.martita_voz to authenticated;
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$
declare m uuid; n int;
begin
  select id into m from martita_mensajes where texto = 'hola Agustín';
  insert into martita_voz (mensaje_id) values (m);
  assert (select estado from martita_voz where mensaje_id = m) = 'pendiente', 'el pedido debería nacer pendiente';
  -- Pedirlo de nuevo no lo duplica (la web usa «on conflict do nothing»).
  insert into martita_voz (mensaje_id) values (m) on conflict (owner_id, mensaje_id) do nothing;
  select count(*) into n from martita_voz; assert n = 1, 'un audio por mensaje';
  begin
    update martita_voz set estado = 'cantando';
    raise exception 'un estado inventado no debería entrar';
  exception when check_violation then null;
  end;
  -- Martita sube el audio a su carpeta y marca el pedido.
  insert into storage.objects (bucket_id, name) values ('martita-voz', '11111111-1111-1111-1111-111111111111/' || m || '.mp3');
  update martita_voz set estado = 'listo', ruta = '11111111-1111-1111-1111-111111111111/' || m || '.mp3', respondido = now();
  -- Fuera de su carpeta, no.
  begin
    insert into storage.objects (bucket_id, name) values ('martita-voz', '22222222-2222-2222-2222-222222222222/x.mp3');
    raise exception 'RLS permitió subir audio a la carpeta de otro';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('martita-voz', 'suelto.mp3');
    raise exception 'RLS permitió subir audio fuera de una carpeta';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Otro usuario no ve ni pide audios de lo ajeno.
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; m uuid; begin
  select count(*) into n from martita_voz; assert n = 0, 'usuario 2 no debería ver pedidos ajenos';
  select count(*) into n from storage.objects; assert n = 0, 'usuario 2 no debería ver audios ajenos';
  delete from storage.objects;
  reset role;
  select count(*) into n from storage.objects; assert n = 1, 'usuario 2 no debería poder borrar audios ajenos';
  select id into m from martita_mensajes where texto = 'hola Agustín';
  set role authenticated;
  begin
    insert into martita_voz (owner_id, mensaje_id) values ('11111111-1111-1111-1111-111111111111', m);
    raise exception 'RLS permitió pedir audio a nombre de otro';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ begin
  assert exists (select from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'martita_voz'),
    'martita_voz debería estar en tiempo real';
  assert (select not public from storage.buckets where id = 'martita-voz'), 'el cajón de audios debería ser privado';
  -- Si se borra el mensaje, se va su pedido.
  delete from martita_mensajes where texto = 'hola Agustín';
  assert not exists (select from martita_voz), 'el pedido debería irse con su mensaje';
end $$;
\echo 'PRUEBAS DE LA VOZ DE MARTITA PASARON'
