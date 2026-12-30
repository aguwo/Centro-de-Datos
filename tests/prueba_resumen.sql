-- SQL 0062: el resumen de una nota. Quién y cuándo los pone la base, se desactualiza al cambiar el texto y se deshace.
insert into auth.users (id) values ('b0620000-0000-0000-0000-000000000001'), ('b0620000-0000-0000-0000-000000000002') on conflict do nothing;
set role authenticated;
set request.jwt.claims = '{"sub":"b0620000-0000-0000-0000-000000000001","session_id":"s62","amr":[{"method":"oauth"}]}';
set request.jwt.claim.sub = 'b0620000-0000-0000-0000-000000000001';
insert into nodos (id, tipo_id, titulo, contenido, resumen, resumen_quien)
select 'b0620000-0000-0000-0000-0000000000a1', id, 'Nota con resumen', 'texto uno', 'De qué trata', 'sesion:falsa' from tipos where clave = 'nota' and owner_id is null;

do $$ declare n nodos; r record; antes timestamptz; veces int; h bigint; begin
  select * into n from nodos where id = 'b0620000-0000-0000-0000-0000000000a1';
  assert n.resumen_quien = 'sesion:s62' and n.resumen_en is not null, 'la firma la pone la base';
  update nodos set resumen_quien = 'sesion:falsa', resumen_en = '2000-01-01' where id = n.id;
  assert (select resumen_quien = 'sesion:s62' and resumen_en > '2001-01-01' from nodos where id = n.id), 'no se falsifica';
  -- Cambiar el estado no lo desactualiza; cambiar el texto, sí.
  update nodos set estado = 'Hecho' where id = n.id;
  assert not (select viejo from resumenes_de(array[n.id])), 'estado';
  update nodos set contenido = 'texto dos' where id = n.id;
  assert (select viejo from resumenes_de(array[n.id])), 'quedó viejo';
  -- El mismo resumen reenviado vuelve a valer, sin contar como edición de la nota.
  select actualizado_en, ediciones into antes, veces from nodos where id = n.id;
  update nodos set resumen = 'De qué trata' where id = n.id;
  assert not (select viejo from resumenes_de(array[n.id])), 'reafirmado';
  assert (select actualizado_en = antes and ediciones = veces from nodos where id = n.id), 'resumir no es editar';
  -- Deshacer un resumen nuevo devuelve el anterior tal como estaba.
  update nodos set contenido = 'texto tres' where id = n.id;
  update nodos set resumen = 'Otro' where id = n.id;
  select id into h from historial where nodo_id = n.id order by id desc limit 1;
  assert (deshacer(array[h]) ->> 'ok')::boolean, 'deshacer';
  select * into r from resumenes_de(array[n.id]);
  assert r.resumen = 'De qué trata' and r.viejo, 'vuelve con su firma: ' || r::text;
  -- Resumir después de editar no impide deshacer la edición.
  update nodos set contenido = 'texto cuatro' where id = n.id;
  select id into h from historial where nodo_id = n.id order by id desc limit 1;
  update nodos set resumen = 'Del cuatro' where id = n.id;
  assert (deshacer(array[h]) ->> 'ok')::boolean, 'deshacer la edición ya resumida';
  assert (select contenido = 'texto tres' and resumen = 'Del cuatro' from nodos where id = n.id), 'solo vuelve el texto';
  -- Vacío lo quita.
  update nodos set resumen = '  ' where id = n.id;
  assert (select resumen is null and resumen_de is null from nodos where id = n.id), 'quitar';
  update nodos set resumen = 'Privado' where id = n.id;
end $$;

set request.jwt.claims = '{"sub":"b0620000-0000-0000-0000-000000000002","amr":[{"method":"oauth"}]}';
set request.jwt.claim.sub = 'b0620000-0000-0000-0000-000000000002';
do $$ begin
  assert not exists (select 1 from resumenes_de(array['b0620000-0000-0000-0000-0000000000a1'::uuid])), 'otra cuenta lee lo ajeno';
  update nodos set resumen = 'intruso' where id = 'b0620000-0000-0000-0000-0000000000a1';
  assert not found, 'otra cuenta escribe lo ajeno';
end $$;
reset role;
reset request.jwt.claims;
reset request.jwt.claim.sub;
