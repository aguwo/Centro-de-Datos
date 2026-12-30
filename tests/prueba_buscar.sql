-- SQL 0061: buscar por relevancia. El orden, las palabras que faltan, las carpetas y que cada cuenta vea solo lo suyo.
insert into auth.users (id) values ('b0610000-0000-0000-0000-000000000001'), ('b0610000-0000-0000-0000-000000000002') on conflict do nothing;
set role authenticated;
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
set request.jwt.claim.sub = 'b0610000-0000-0000-0000-000000000001';
insert into nodos (id, tipo_id, titulo) select 'b0610000-0000-0000-0000-0000000000a0', id, 'Jardín' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, contenido, padre_id, estado, archivado)
select ('b0610000-0000-0000-0000-0000000000' || x.fin)::uuid, t.id, x.titulo, x.contenido, x.padre::uuid, x.estado, x.archivado
from (values
  ('b1', 'nota', 'Todo lo del año', repeat('El riego automático del patio, la poda, el pasto y otras cosas distintas número ' || 'uno. ', 60)
     || (select string_agg('palabra' || i, ' ') from generate_series(1, 3000) i), 'b0610000-0000-0000-0000-0000000000a0', null, false),
  ('b2', 'proyecto', 'Riego automático', 'Parte a las ocho.', 'b0610000-0000-0000-0000-0000000000a0', null, false),
  ('b3', 'tarea', 'Comprar mangueras. Detalle: para el riego automático del patio', 'En calce.mjs', 'b0610000-0000-0000-0000-0000000000b2', 'Por hacer', false),
  ('b4', 'nota', 'Riego automático viejo', '', 'b0610000-0000-0000-0000-0000000000a0', null, true)
) as x(fin, tipo, titulo, contenido, padre, estado, archivado) join tipos t on t.clave = x.tipo and t.owner_id is null;

do $$ declare ids text[]; r record; begin
  -- El título gana a la nota gigante que lo menciona mil veces; sin tildes; lo de «Detalle» no cuenta como título.
  select array_agg(right(id::text, 2)) into ids from buscar_nodos('riego automatico');
  assert ids = array['b2', 'b3', 'b1'] or ids = array['b2', 'b1', 'b3'], 'orden: ' || ids::text;
  assert (select titulo from nodos_indice where nodo_id = 'b0610000-0000-0000-0000-0000000000b3') = 'comprar mangueras', 'el título de verdad';
  -- Lo que falta se dice, y no se pierde el resultado.
  select * into r from buscar_nodos('mangueras television') limit 1;
  assert right(r.id::text, 2) = 'b3' and r.faltan = array['television'], 'falta: ' || r::text;
  -- Con comillas o con -palabra sale solo lo que lo cumple.
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('"riego automático" -mangueras -poda')) = array['b2'], 'estricto';
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('"calce.mjs"')) = array['b3'], 'comillas con signos';
  assert not exists (select 1 from buscar_nodos('riego -calce.mjs') where right(id::text, 2) = 'b3'), 'excluir con signos';
  assert (select array_agg(right(id::text, 2) order by right(id::text, 2)) from buscar_nodos('mangueras or poda')) = array['b1', 'b3'], 'or';
  assert (select bool_and(faltan = '{}') from buscar_nodos('mangueras or poda')), 'con «or» no falta nada';
  assert (select array_agg(right(id::text, 2) order by right(id::text, 2)) from buscar_nodos('-mangueras', p_dentro => 'b0610000-0000-0000-0000-0000000000a0')) = array['b1', 'b2'], 'solo negativa';
  -- Los signos no esconden palabras, y un pedazo del título también sirve.
  assert (select right(id::text, 2) from buscar_nodos('calce') limit 1) = 'b3', 'calce.mjs';
  assert (select right(id::text, 2) from buscar_nodos('mangue') limit 1) = 'b3', 'un pedazo';
  -- Tipo, estado, carpeta (a cualquier profundidad y sin contarse ella) y archivo.
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('riego', p_tipo => 'tarea')) = array['b3'], 'tipo';
  assert (select array_agg(right(id::text, 2)) from buscar_nodos(null, p_estado => 'Por hacer')) = array['b3'], 'estado, sin texto';
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('riego', p_dentro => 'b0610000-0000-0000-0000-0000000000b2')) = array['b3'], 'carpeta';
  assert (select count(*) from buscar_nodos(null, p_dentro => 'b0610000-0000-0000-0000-0000000000a0')) = 3, 'toda la carpeta';
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('riego', p_archivados => true)) = array['b4'], 'archivado';
  -- El total cuenta también lo que no cabe; textos raros no fallan.
  select * into r from buscar_nodos('riego automatico', p_limite => 1);
  assert r.total = 3, 'total ' || r.total;
  perform buscar_nodos(x) from unnest(array['', '   ', 'de la', '''"((', '" -', ':* & |', '\', '😀', repeat('a ', 5000)]) x;
  -- El índice sigue al nodo.
  update nodos set titulo = 'Riego por goteo', contenido = 'nada' where id = 'b0610000-0000-0000-0000-0000000000b2';
  assert (select right(id::text, 2) from buscar_nodos('goteo') limit 1) = 'b2', 'se actualiza al editar';
  assert length(buscar_vector('Rareza', (select string_agg(md5(i::text) || md5((i + 50000)::text), '+') from generate_series(1, 16000) i))) > 1000, 'lo que no cabe se indexa por su comienzo';
  -- Un texto enorme se guarda igual y se encuentra por su título.
  update nodos set titulo = 'Enorme rareza', contenido = (select string_agg(md5(i::text) || md5((i + 50000)::text), '+') from generate_series(1, 14000) i)
    where id = 'b0610000-0000-0000-0000-0000000000b1';
  assert (select right(id::text, 2) from buscar_nodos('rareza') limit 1) = 'b1', 'el texto enorme';
  -- Nadie lo escribe a mano.
  begin update nodos_indice set titulo = 'x'; raise exception 'escribió el índice';
  exception when insufficient_privilege then null; end;
end $$;

-- Un proyecto compartido, con una cosa de un tipo propio de su dueña: quien participa la encuentra, y lo demás no.
reset role;
insert into tipos (id, owner_id, clave, nombre, contiene) values ('b0610000-0000-0000-0000-0000000000f1', 'b0610000-0000-0000-0000-000000000001', 'herramienta', 'Herramienta', '{}');
update tipos set contiene = array['*'] where clave = 'proyecto' and owner_id is null and not ('*' = any (contiene)) and not ('herramienta' = any (contiene));
insert into nodos (id, owner_id, tipo_id, titulo, padre_id) values ('b0610000-0000-0000-0000-0000000000b5', 'b0610000-0000-0000-0000-000000000001', 'b0610000-0000-0000-0000-0000000000f1', 'Tijera de podar compartida', 'b0610000-0000-0000-0000-0000000000b2');
insert into miembros (proyecto_id, usuario_id, rol, aceptado) values ('b0610000-0000-0000-0000-0000000000b2', 'b0610000-0000-0000-0000-000000000002', 'lector', true);
set role authenticated;
set request.jwt.claim.sub = 'b0610000-0000-0000-0000-000000000002';
do $$ begin
  assert (select array_agg(right(id::text, 2)) from buscar_nodos('tijera', p_tipo => 'herramienta', p_dentro => 'b0610000-0000-0000-0000-0000000000b2')) = array['b5'], 'lo compartido se encuentra';
  assert (select count(*) from buscar_nodos('rareza')) = 0, 'lo no compartido, no';
end $$;
reset role;
delete from miembros where proyecto_id = 'b0610000-0000-0000-0000-0000000000b2';
set role authenticated;
do $$ begin
  assert (select count(*) from buscar_nodos('riego')) = 0, 'otra cuenta encuentra lo ajeno';
  assert (select count(*) from buscar_nodos(null, p_dentro => 'b0610000-0000-0000-0000-0000000000a0')) = 0, 'otra cuenta mira una carpeta ajena';
  assert (select count(*) from nodos_indice) = (select count(*) from nodos), 'el índice muestra más que los nodos';
end $$;
reset role;
reset request.jwt.claims;
do $$ begin
  assert not has_function_privilege('anon', 'public.buscar_nodos(text, text, text, boolean, uuid, integer)', 'execute'), 'anon puede buscar';
  assert not has_table_privilege('anon', 'public.nodos_indice', 'select'), 'anon lee el índice';
end $$;
delete from nodos where owner_id = 'b0610000-0000-0000-0000-000000000001';
delete from tipos where id = 'b0610000-0000-0000-0000-0000000000f1';
do $$ begin assert (select count(*) from nodos_indice i left join nodos n on n.id = i.nodo_id where n.id is null) = 0, 'quedó algo sin nodo'; end $$;
