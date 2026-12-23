-- Prueba del paso 312: los archivos de un bloque. Autora (d), a quien se le comparte (e) y extraño (f). Se corre con tests/probar_bd.sh
insert into auth.users (id) values ('d3120000-0000-0000-0000-00000000000d'), ('e3120000-0000-0000-0000-00000000000e'), ('f3120000-0000-0000-0000-00000000000f');
create table if not exists prueba_c (k text primary key, id uuid);
grant all on prueba_c to authenticated;
set role authenticated;
set request.jwt.claims = '';
set request.jwt.claim.sub = 'e3120000-0000-0000-0000-00000000000e';
insert into perfiles (usuario) values ('miembro312');
set request.jwt.claim.sub = 'd3120000-0000-0000-0000-00000000000d';
insert into perfiles (usuario) values ('autora312');
insert into nodos (id, tipo_id, titulo) select 'd3120000-0000-0000-0000-0000000000d0', id, 'Área' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd3120000-0000-0000-0000-0000000000d1', id, 'Proyecto', 'd3120000-0000-0000-0000-0000000000d0' from tipos where clave = 'proyecto' and owner_id is null;
select invitar('d3120000-0000-0000-0000-0000000000d1', 'miembro312', 'lector');
set request.jwt.claim.sub = 'e3120000-0000-0000-0000-00000000000e';
select responder_invitacion('d3120000-0000-0000-0000-0000000000d1', true);

set request.jwt.claim.sub = 'd3120000-0000-0000-0000-00000000000d';
set request.jwt.claims = '{"sub":"d3120000-0000-0000-0000-00000000000d","client_id":"mi-ia"}';
do $$ declare r record; png text := encode('\x89504e470d0a1a0a00'::bytea, 'base64'); m jsonb := '{"permisos":[],"sitios":[]}'; begin
  select * into r from guardar_bloque(null, 'Con foto', '', '/* la privada no se usa */ centro.dibujar(''<img src="archivo:foto">'')', m, null);
  insert into prueba_c values ('b', r.id);
  assert (select tipo from guardar_archivo_de_bloque(r.id, 'foto', png)) = 'image/png', 'la IA debería poder agregar';
  perform guardar_archivo_de_bloque(r.id, 'privada', png);
  begin perform guardar_archivo_de_bloque(r.id, 'foto', png); raise exception 'MAL reemplazó'; exception when unique_violation then null; end;
  begin perform guardar_archivo_de_bloque(r.id, 'svg', encode('<svg onload="x">', 'base64')); raise exception 'MAL tipo'; exception when invalid_parameter_value then null; end;
  begin perform guardar_archivo_de_bloque(r.id, 'svg', '%%%'); raise exception 'MAL base64'; exception when invalid_parameter_value then null; end;
  begin perform guardar_archivo_de_bloque(r.id, '../x', png); raise exception 'MAL nombre'; exception when invalid_parameter_value then null; end;
  begin perform guardar_archivo_de_bloque(r.id, 'grande', encode('\x89504e470d0a1a0a'::bytea || decode(repeat('00', 1000000), 'hex'), 'base64')); raise exception 'MAL peso'; exception when invalid_parameter_value then null; end;
  begin perform quitar_archivo_de_bloque(r.id, 'foto'); raise exception 'MAL una IA borró'; exception when insufficient_privilege then null; end;
  begin insert into bloque_archivos values (r.id, 'zz', 'image/png', 1, '\x00'); raise exception 'MAL a mano'; exception when insufficient_privilege then null; end;
  begin delete from bloque_archivos; raise exception 'MAL borró a mano'; exception when insufficient_privilege then null; end;
  for i in 3..12 loop perform guardar_archivo_de_bloque(r.id, 'n' || i, png); end loop;
  begin perform guardar_archivo_de_bloque(r.id, 'n13', png); raise exception 'MAL cantidad'; exception when program_limit_exceeded then null; end;
  assert leer_archivo_de_bloque(r.id, 'foto') = png, 'no vuelve igual';
end $$;
set request.jwt.claims = '';
select compartir_bloque((select id from prueba_c where k = 'b'), 'd3120000-0000-0000-0000-0000000000d1');
-- A quien se le comparte: solo lo que nombra el código que puede ver.
set request.jwt.claim.sub = 'e3120000-0000-0000-0000-00000000000e';
do $$ declare b uuid := (select id from prueba_c where k = 'b'); begin
  assert (select array_agg(nombre) from bloque_archivos) = array['foto'], 'debería ver solo la foto';
  assert leer_archivo_de_bloque(b, 'privada') is null, 'leyó una que el código no nombra';
  begin perform guardar_archivo_de_bloque(b, 'mia', encode('\x89504e470d0a1a0a00'::bytea, 'base64')); raise exception 'MAL guardó en uno ajeno'; exception when no_data_found then null; end;
  begin perform quitar_archivo_de_bloque(b, 'foto'); raise exception 'MAL quitó uno ajeno'; exception when no_data_found then null; end;
end $$;
set request.jwt.claim.sub = 'f3120000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from bloque_archivos) = 0, 'un extraño ve archivos';
  assert leer_archivo_de_bloque((select id from prueba_c where k = 'b'), 'foto') is null, 'un extraño lee';
end $$;
set request.jwt.claim.sub = 'd3120000-0000-0000-0000-00000000000d';
select compartir_bloque((select id from prueba_c where k = 'b'), null);
set request.jwt.claim.sub = 'e3120000-0000-0000-0000-00000000000e';
do $$ begin assert (select count(*) from bloque_archivos) = 0, 'dejó de compartirse y se sigue viendo'; end $$;
set request.jwt.claim.sub = 'd3120000-0000-0000-0000-00000000000d';
select quitar_archivo_de_bloque((select id from prueba_c where k = 'b'), 'foto');
do $$ begin assert (select count(*) from bloque_archivos where nombre = 'foto') = 0, 'la dueña no pudo quitar'; end $$;
reset role;
drop table prueba_c;
