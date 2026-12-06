-- Paso 215: los reportes. Cada cuenta escribe y ve los suyos; solo la dueña del servidor los ve todos y cambia su estado.
-- Se corre con tests/probar_bd.sh después de prueba_dueno_servidor.sql (el usuario 1 es dueño; el 2, otra cuenta).
set role authenticated;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; r uuid; begin
  insert into reportes (clase, que_paso, que_esperabas, gravedad, contexto)
    values ('error', 'No se guarda el hábito', 'Que quedara marcado', 'no_me_deja', '{"version": "0.12.11", "apartado": "hoy"}')
    returning id into r;
  insert into reportes (clase, que_paso) values ('idea', 'Un modo compacto');
  assert (select count(*) from reportes) = 2, 'la cuenta debería ver sus 2 reportes';
  assert (select estado from reportes where id = r) = 'nuevo', 'un reporte nace nuevo';
  -- No elige su estado, ni lo cambia, ni lo borra.
  begin insert into reportes (que_paso, estado) values ('x', 'arreglado'); raise exception 'eligió el estado al reportar';
  exception when insufficient_privilege then null; end;
  update reportes set estado = 'arreglado' where id = r;
  get diagnostics n = row_count; assert n = 0, 'la cuenta cambió el estado de su reporte';
  delete from reportes where id = r;
  get diagnostics n = row_count; assert n = 0, 'la cuenta borró su reporte';
  -- No reporta a nombre de otra.
  begin insert into reportes (owner_id, que_paso) values ('11111111-1111-1111-1111-111111111111', 'x');
    raise exception 'reportó a nombre de otra cuenta';
  exception when insufficient_privilege then null; end;
  -- Una idea sin gravedad; un reporte vacío o con una captura de otra carpeta, no.
  begin insert into reportes (clase, que_paso, gravedad) values ('idea', 'x', 'molesta'); raise exception 'idea con gravedad';
  exception when check_violation then null; end;
  begin insert into reportes (que_paso) values ('   '); raise exception 'aceptó un reporte vacío';
  exception when check_violation then null; end;
  begin insert into reportes (que_paso, captura)
    values ('x', '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png');
    raise exception 'aceptó una captura de la carpeta de otra cuenta';
  exception when check_violation then null; end;
  insert into reportes (que_paso, captura)
    values ('con captura', '22222222-2222-2222-2222-222222222222/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png');
  -- El cajón de capturas: en tu carpeta sí; en la de otra, no.
  insert into storage.objects (bucket_id, name) values ('reportes', '22222222-2222-2222-2222-222222222222/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png');
  begin insert into storage.objects (bucket_id, name) values ('reportes', '11111111-1111-1111-1111-111111111111/b.png');
    raise exception 'subió una captura a la carpeta de otra cuenta';
  exception when insufficient_privilege then null; end;
  -- El tope: 10 al día (ya lleva 3).
  for i in 1..7 loop insert into reportes (que_paso) values ('relleno ' || i); end loop;
  begin insert into reportes (que_paso) values ('el 11'); raise exception 'pasó el tope de 10 al día';
  exception when raise_exception then
    if sqlerrm not like 'Llegaste al tope%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare r uuid; antes timestamptz; begin
  assert (select count(*) from reportes where owner_id = '22222222-2222-2222-2222-222222222222') = 10, 'la dueña debería ver los reportes de otra cuenta';
  assert (select count(*) from storage.objects where bucket_id = 'reportes') = 1, 'la dueña debería ver las capturas';
  select id, actualizado into r, antes from reportes where que_paso = 'No se guarda el hábito';
  update reportes set estado = 'arreglado', arreglado_en = '0.12.12', respuesta = 'Listo' where id = r;
  assert (select arreglado_en from reportes where id = r) = '0.12.12', 'la dueña debería marcarlo arreglado';
  assert (select actualizado from reportes where id = r) >= antes, 'debería quedar la hora del cambio';
  update reportes set estado = 'en_arreglo' where id = r;
  assert (select arreglado_en from reportes where id = r) is null, 'si deja de estar arreglado, la versión se borra';
  -- Ni la dueña cambia lo que escribió otra persona.
  begin update reportes set que_paso = 'otra cosa' where id = r; raise exception 'la dueña cambió el texto de un reporte';
  exception when insufficient_privilege then null; end;
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from reportes where respuesta = 'Listo') = 1, 'la cuenta debería ver la respuesta';
  assert (select count(*) from reportes where owner_id <> '22222222-2222-2222-2222-222222222222') = 0, 'la cuenta no debería ver reportes ajenos';
end $$;
reset role;
delete from storage.objects where bucket_id = 'reportes';
delete from reportes;
\echo 'PRUEBAS DE REPORTES PASARON'
