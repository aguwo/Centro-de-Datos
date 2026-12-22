-- Prueba del paso 306: bloques programados. Dueña del servidor (1), autora (a), miembro (b) y extraño (c).
-- Se corre con tests/probar_bd.sh
insert into auth.users (id) values ('a3060000-0000-0000-0000-00000000000a'), ('b3060000-0000-0000-0000-00000000000b'), ('c3060000-0000-0000-0000-00000000000c');
insert into servidor_duenos (usuario) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
create table if not exists prueba_b (k text primary key, id uuid);
grant all on prueba_b to authenticated;
set role authenticated;
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
insert into perfiles (usuario) values ('miembro306');
insert into nodos (id, tipo_id, titulo) select 'b3060000-0000-0000-0000-0000000000b1', id, 'Carpeta de b' from tipos where clave = 'area' and owner_id is null;
set request.jwt.claim.sub = 'a3060000-0000-0000-0000-00000000000a';
insert into perfiles (usuario, nombre) values ('autora306', 'Autora');
insert into nodos (id, tipo_id, titulo) select 'a3060000-0000-0000-0000-0000000000a0', id, 'Área' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'a3060000-0000-0000-0000-0000000000a1', id, 'Proyecto', 'a3060000-0000-0000-0000-0000000000a0' from tipos where clave = 'proyecto' and owner_id is null;
select invitar('a3060000-0000-0000-0000-0000000000a1', 'miembro306', 'lector');
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
select responder_invitacion('a3060000-0000-0000-0000-0000000000a1', true);

-- La IA de la autora (su token trae client_id) crea un bloque: nace encendido, sin internet ni escritura.
set request.jwt.claim.sub = 'a3060000-0000-0000-0000-00000000000a';
set request.jwt.claims = '{"sub":"a3060000-0000-0000-0000-00000000000a","client_id":"mi-ia"}';
do $$ declare r record; m jsonb := '{"permisos":["leer:nodos:tarea","crear:nodos:tarea"],"sitios":["https://a.example.com/x"]}'; n int; begin
  select * into r from guardar_bloque(null, 'Mi bloque', 'probar', 'centro.dibujar("a")', m, 'a3060000-0000-0000-0000-0000000000a0');
  insert into prueba_b values ('a', r.id);
  assert r.version = 1 and r.encendido and not r.internet and not r.escribir, 'debería nacer encendido y sin internet ni escritura';
  assert (select pagina_id from bloques where id = r.id) = 'a3060000-0000-0000-0000-0000000000a0', 'no quedó en su página';
  begin perform guardar_bloque(null, 'x', '', 'x', m, 'b3060000-0000-0000-0000-0000000000b1'); raise exception 'MAL página ajena';
  exception when no_data_found then null; end;
  -- La IA no da permisos, no comparte, no recupera ni apaga, y nadie escribe las tablas a mano.
  begin perform permitir_bloque(r.id, 1, true, true, true); raise exception 'MAL una IA dio permisos'; exception when insufficient_privilege then null; end;
  begin perform compartir_bloque(r.id, 'a3060000-0000-0000-0000-0000000000a1'); raise exception 'MAL una IA compartió'; exception when insufficient_privilege then null; end;
  begin update bloque_permisos set internet = true; raise exception 'MAL permisos a mano'; exception when insufficient_privilege then null; end;
  begin insert into bloque_versiones values (r.id, 9, 'x', m); raise exception 'MAL versión a mano'; exception when insufficient_privilege then null; end;
  begin update bloque_versiones set codigo = 'otro'; raise exception 'MAL cambió una versión'; exception when insufficient_privilege then null; end;
  begin delete from bloques; raise exception 'MAL borró'; exception when insufficient_privilege then null; end;
  perform archivar_bloque(r.id, true);
  begin perform archivar_bloque(r.id, false); raise exception 'MAL una IA recuperó'; exception when insufficient_privilege then null; end;
end $$;
-- Martita entra al MCP con una sesión normal: la delata el canal que pone el servidor.
set request.jwt.claims = '{"sub":"a3060000-0000-0000-0000-00000000000a","session_id":"x"}';
set request.headers = '{"x-centro-canal":"mcp"}';
do $$ begin perform permitir_bloque((select id from prueba_b where k = 'a'), 1, true, true, true); raise exception 'MAL por el MCP se dieron permisos';
exception when insufficient_privilege then null; end $$;
set request.headers = '{"x-centro-canal":"web"}';
-- La persona, en la web.
do $$ declare b uuid := (select id from prueba_b where k = 'a'); r record; begin
  perform archivar_bloque(b, false);
  begin perform permitir_bloque(b, 7, true, true, true); raise exception 'MAL aceptó una versión que no existe'; exception when serialization_failure then null; end;
  perform permitir_bloque(b, 1, true, true, true);
  -- Leer algo nuevo con internet encendido también se vuelve a preguntar.
  begin
    select * into r from guardar_bloque(b, null, null, null, '{"permisos":["leer:nodos:tarea","crear:nodos:tarea","leer:nodos:nota"],"sitios":["https://a.example.com/x"]}', null);
    assert not r.internet and r.escribir, 'leer algo nuevo debería volver a preguntar por internet';
    raise exception 'deshacer' using errcode = 'P0001';
  exception when raise_exception then if sqlerrm <> 'deshacer' then raise; end if; end;
  -- Cambiar solo el código conserva lo aceptado; pedir otro sitio u otra escritura lo vuelve a preguntar.
  select * into r from guardar_bloque(b, null, null, 'v2', null, null);
  assert r.version = 2 and r.internet and r.escribir, 'cambiar el código no debería quitar lo aceptado';
  select * into r from guardar_bloque(b, null, null, null, '{"permisos":["leer:nodos:tarea","crear:nodos:tarea"],"sitios":["https://a.example.com/x","https://b.example.com"]}', null);
  assert r.version = 3 and not r.internet and r.escribir, 'otro sitio debería volver a preguntar';
  select * into r from guardar_bloque(b, null, null, null, '{"permisos":["leer:nodos:tarea","crear:nodos:tarea","archivar:nodos:tarea"],"sitios":[]}', null);
  assert not r.escribir, 'otra escritura debería volver a preguntar';
  assert not (select visto from bloque_permisos where bloque_id = b), 'pide más: hay que mostrar el aviso';
  begin perform compartir_bloque(b, 'a3060000-0000-0000-0000-0000000000a0'); raise exception 'MAL compartió en algo no compartido'; exception when insufficient_privilege then null; end;
  begin perform apagar_bloques('todos', true); raise exception 'MAL apagó sin ser dueña'; exception when insufficient_privilege then null; end;
  begin insert into bloques_apagados values ('todos'); raise exception 'MAL apagó a mano'; exception when insufficient_privilege then null; end;
  assert (select count(*) from bloques_de_todos()) = 0, 'una cuenta común vio los bloques de todos';
end $$;

-- Sin compartir, el miembro no ve nada.
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
do $$ begin assert (select count(*) from bloques) + (select count(*) from bloque_versiones) + (select count(*) from bloque_permisos) = 0, 'b vio un bloque no compartido'; end $$;
set request.jwt.claim.sub = 'a3060000-0000-0000-0000-00000000000a';
select compartir_bloque((select id from prueba_b where k = 'a'), 'a3060000-0000-0000-0000-0000000000a1');
-- Compartido: lo ve, pero sin permisos (no hereda), y no lo puede cambiar.
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
do $$ declare b uuid := (select id from prueba_b where k = 'a'); begin
  assert (select count(*) from bloques where id = b) = 1, 'b debería verlo';
  assert (select count(*) from bloque_permisos) = 0, 'b heredó permisos';
  assert (select array_agg(version) from bloque_versiones) = array[4], 'b vio versiones de antes de compartirlo';
  begin perform guardar_bloque(b, 'robado', null, null, null, null); raise exception 'MAL b lo cambió'; exception when no_data_found then null; end;
  begin perform archivar_bloque(b, true); raise exception 'MAL b lo archivó'; exception when no_data_found then null; end;
  begin perform compartir_bloque(b, null); raise exception 'MAL b lo dejó de compartir'; exception when no_data_found then null; end;
  perform permitir_bloque(b, 4, true, false, true);
end $$;
-- La autora lo cambia: b sigue en la versión que aprobó hasta aceptar la nueva.
set request.jwt.claim.sub = 'a3060000-0000-0000-0000-00000000000a';
select guardar_bloque((select id from prueba_b where k = 'a'), null, null, 'v5', null, null);
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
do $$ declare b uuid := (select id from prueba_b where k = 'a'); begin
  assert (select version from bloque_permisos where bloque_id = b) = 4, 'b debería seguir en la 4';
  assert (select version from bloques where id = b) = 5, 'b debería saber que hay otra';
  assert (select array_agg(version order by version) from bloque_versiones) = array[4, 5], 'b debería ver la suya y la nueva';
  perform permitir_bloque(b, 4, false, false, false);
  perform permitir_bloque(b, 5, true, false, false);
end $$;
-- El extraño no ve nada ni se da permisos.
set request.jwt.claim.sub = 'c3060000-0000-0000-0000-00000000000c';
do $$ begin
  assert (select count(*) from bloques) + (select count(*) from bloque_versiones) + (select count(*) from bloque_permisos) = 0, 'el extraño vio algo';
  begin perform permitir_bloque((select id from prueba_b where k = 'a'), 5, true, true, true); raise exception 'MAL el extraño se dio permisos'; exception when no_data_found then null; end;
end $$;
-- La dueña del servidor: ve nombres para apagar, nunca el código; apaga y todos lo ven. Su IA no puede.
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from bloques_de_todos() where nombre = 'Mi bloque' and de = 'Autora') = 1, 'la dueña debería ver el nombre';
  assert (select count(*) from bloque_versiones) = 0, 'la dueña vio código ajeno';
  perform apagar_bloques('todos', true);
end $$;
set request.jwt.claims = '{"client_id":"mi-ia"}';
do $$ begin perform apagar_bloques('todos', false); raise exception 'MAL una IA levantó el apagado'; exception when insufficient_privilege then null; end $$;
set request.jwt.claims = '{}';
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
do $$ begin assert (select count(*) from bloques_apagados where cual = 'todos') = 1, 'b debería ver el apagado'; end $$;
-- La autora echa a b: deja de verlo, código incluido.
set request.jwt.claim.sub = 'a3060000-0000-0000-0000-00000000000a';
select quitar_miembro('a3060000-0000-0000-0000-0000000000a1', 'b3060000-0000-0000-0000-00000000000b');
set request.jwt.claim.sub = 'b3060000-0000-0000-0000-00000000000b';
do $$ begin assert (select count(*) from bloques) + (select count(*) from bloque_versiones) = 0, 'b lo siguió viendo después de salir'; end $$;
reset role;
delete from bloques_apagados;
drop table prueba_b;
reset request.jwt.claims; reset request.headers;
