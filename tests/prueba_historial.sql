-- Prueba del paso 279 (C2): el historial de cambios del Centro (SQL 0049).
-- Se corre con tests/probar_bd.sh, después de pegar el 0049 por segunda vez.
-- Cuentas propias (a49…, b49…, e49…) para no chocar con las otras pruebas.

insert into auth.users (id) values
  ('a4900000-0000-0000-0000-00000000000a'), ('b4900000-0000-0000-0000-00000000000b'), ('e4900000-0000-0000-0000-00000000000e');

-- Cambia de cuenta como lo hace Supabase: el token (claims) y los encabezados de la petición.
create schema if not exists prueba279;
create or replace function prueba279.como(sub text, claims jsonb default '{}', headers jsonb default '{}') returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(sub, ''), false),
         set_config('request.jwt.claims', case when sub is null then '' else (claims || jsonb_build_object('sub', sub))::text end, false),
         set_config('request.headers', headers::text, false)
$$;
-- Id del último cambio que cumple algo (para no repetir la consulta en cada assert).
create or replace function prueba279.ultimo(f text, acc text) returns bigint language sql as $$
  select max(id) from public.historial where fila = f and accion = acc
$$;
grant usage on schema prueba279 to authenticated;
grant execute on all functions in schema prueba279 to authenticated;

set role authenticated;

-- 1. Crear, editar, archivar desde la web --------------------------------------------------------------------------
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-web"}',
                      '{"x-centro-canal": "Web", "x-centro-conversacion": "conv-1"}');
insert into nodos (id, tipo_id, titulo) select 'a4900000-0000-0000-0000-0000000000a0', id, 'Personal' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'a4900000-0000-0000-0000-0000000000b0', id, 'Casa', 'a4900000-0000-0000-0000-0000000000a0' from tipos where clave = 'proyecto' and owner_id is null;
insert into nodos (id, tipo_id, titulo, contenido, padre_id) select 'a4900000-0000-0000-0000-0000000000c1', id, 'Ideas', 'primera versión', 'a4900000-0000-0000-0000-0000000000b0' from tipos where clave = 'nota' and owner_id is null;
insert into nodos (id, tipo_id, titulo, estado, padre_id) select 'a4900000-0000-0000-0000-0000000000c2', id, 'Pintar', 'Por hacer', 'a4900000-0000-0000-0000-0000000000b0' from tipos where clave = 'tarea' and owner_id is null;
update nodos set titulo = 'Ideas de la casa' where id = 'a4900000-0000-0000-0000-0000000000c1';
update nodos set archivado = true where id = 'a4900000-0000-0000-0000-0000000000c2';

do $$ declare h public.historial; n record; begin
  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c1' and accion = 'crear';
  assert h.id is not null, 'crear una nota no quedó en el historial';
  assert h.owner_id = auth.uid() and h.autor_id = auth.uid(), 'crear: owner_id y autor_id deberían ser la dueña';
  assert h.quien = 'sesion:ses-web', 'crear: quien debería ser sesion:ses-web, es ' || h.quien;
  assert h.canal = 'web', 'crear: el canal debería ser «web» (en minúsculas), es ' || h.canal;
  assert h.conversacion = 'conv-1', 'crear: falta la conversación';
  assert h.tabla = 'nodos' and h.nodo_id = 'a4900000-0000-0000-0000-0000000000c1' and h.titulo = 'Ideas', 'crear: tabla, nodo o título mal';
  assert h.antes is null and h.despues ->> 'titulo' = 'Ideas' and h.despues ->> 'contenido' = 'primera versión', 'crear: el después debería ser la fila entera';
  assert not (h.despues ? 'busqueda'), 'crear: no debería guardar busqueda';

  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c1' and accion = 'editar';
  assert h.antes = '{"titulo": "Ideas"}'::jsonb and h.despues = '{"titulo": "Ideas de la casa"}'::jsonb,
    'editar: solo debería guardar el campo que cambió, guardó ' || h.antes::text || ' → ' || h.despues::text;
  assert h.titulo = 'Ideas de la casa', 'editar: el título mostrado debería ser el nuevo';

  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c2' and accion = 'archivar';
  assert h.id is not null and h.despues = '{"archivado": true}'::jsonb, 'archivar no quedó como «archivar»';

  select * into n from nodos where id = 'a4900000-0000-0000-0000-0000000000c1';
  assert n.ediciones = 1, 'ediciones debería ser 1, es ' || n.ediciones;
  assert n.creado_quien = 'sesion:ses-web' and n.creado_canal = 'web', 'creado_quien/creado_canal mal';
  assert n.editado_por = auth.uid() and n.editado_quien = 'sesion:ses-web', 'editado_por/editado_quien mal';
  select * into n from nodos where id = 'a4900000-0000-0000-0000-0000000000c2';
  assert n.archivado_en is not null and n.ediciones = 1, 'archivar debería llenar archivado_en y contar una edición';
end $$;

update nodos set archivado = false where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ begin
  assert prueba279.ultimo('a4900000-0000-0000-0000-0000000000c2', 'desarchivar') is not null, 'desarchivar no quedó como «desarchivar»';
  assert (select archivado_en from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') is null, 'desarchivar debería vaciar archivado_en';
end $$;

-- 2. Quién y por dónde: MCP (cliente OAuth), Martita (canal propio), cuenta sin sesión -------------------------------
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-mcp", "client_id": "claude-ai"}');
update nodos set estado = 'En curso' where id = 'a4900000-0000-0000-0000-0000000000c2';
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-martita"}', '{"x-centro-canal": "martita"}');
update nodos set estado = 'Esperando' where id = 'a4900000-0000-0000-0000-0000000000c2';
select prueba279.como('a4900000-0000-0000-0000-00000000000a');
update nodos set estado = 'Hecho' where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ declare h public.historial; begin
  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c2' and despues ->> 'estado' = 'En curso';
  assert h.quien = 'cliente:claude-ai' and h.canal = 'mcp' and h.conversacion is null,
    'MCP: debería ser cliente:claude-ai por mcp, es ' || h.quien || ' por ' || h.canal;
  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c2' and despues ->> 'estado' = 'Esperando';
  assert h.quien = 'sesion:ses-martita' and h.canal = 'martita', 'Martita: debería ser sesion:ses-martita por martita';
  select * into h from historial where fila = 'a4900000-0000-0000-0000-0000000000c2' and despues ->> 'estado' = 'Hecho';
  assert h.quien = 'cuenta' and h.canal = 'sin canal', 'sin claims: debería ser cuenta / sin canal, es ' || h.quien || ' / ' || h.canal;
  assert (select editado_quien from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') = 'cuenta', 'editado_quien debería seguir al último';
end $$;

-- 3. Tapar claves --------------------------------------------------------------------------------------------------
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-web"}', '{"x-centro-canal": "web"}');
update nodos set contenido = 'la clave: hunter2xyz' || chr(10) || 'el token sk-ant-abcdefghijklmnopqrstuv' || chr(10) || 'el commit 442e245abcdef0123456789'
 where id = 'a4900000-0000-0000-0000-0000000000c1';
do $$ declare h public.historial; begin
  select * into h from historial where id = prueba279.ultimo('a4900000-0000-0000-0000-0000000000c1', 'editar');
  assert h.despues ->> 'contenido' not like '%hunter2xyz%', 'la clave con etiqueta quedó en el historial';
  assert h.despues ->> 'contenido' not like '%sk-ant-abcdef%', 'la clave sk- quedó en el historial';
  assert h.despues ->> 'contenido' like '%clave: [clave quitada]%', 'la etiqueta «clave:» debería quedar y el valor taparse';
  assert h.despues ->> 'contenido' like '%442e245abcdef0123456789%', 'un hash de git no es una clave: no debería taparse';
  assert h.antes ->> 'contenido' = 'primera versión', 'el antes sin claves no debería cambiar';
  assert h.tapados = '{}', 'tapados es solo lo del antes (aquí no tenía claves), es ' || h.tapados::text;
  -- La nota sí guarda lo que se escribió: solo el historial lo tapa.
  assert (select contenido from nodos where id = 'a4900000-0000-0000-0000-0000000000c1') like '%hunter2xyz%', 'se tapó la nota misma';
  assert public.tapar_texto('-----BEGIN OPENSSH PRIVATE KEY-----' || chr(10) || 'abc' || chr(10) || '-----END OPENSSH PRIVATE KEY-----') = '[clave quitada]',
    'una llave privada entera debería taparse';
  assert public.tapar_claves('{"a": ["password=abcd1234", 3]}'::jsonb) = '{"a": ["password=[clave quitada]", 3]}'::jsonb, 'tapar_claves no recorre el JSON';
  -- Más formas que se escapaban (revisión de Dwight): ningún pedazo del valor puede quedar.
  declare c text; t text; begin
    foreach c in array array[
      'Authorization: Bearer abcdefghijklmnop1234', 'token: Bearer abcdefghijklmnop1234', 'postgres://u:pa55w0rdsecret@h/db',
      'stripe sk_live_abcdefghijklmnop1234', 'supabase sb_secret_abcdefghijklmnop1234', 'password: mi pa55 larga con espacios',
      'PASSWORD="abc def ghi"', 'contraseña: abc', '"api_key": "pa55-en-json"'] loop
      t := public.tapar_texto(c);
      assert t like '%[clave quitada]%' and t !~ '(1234|pa55|abc def|: abc$|en-json)', 'no se tapó bien «' || c || '» → «' || t || '»';
    end loop;
    t := public.tapar_texto('la clave del éxito es la constancia');
    assert t = 'la clave del éxito es la constancia', 'una frase sin clave no debería taparse: ' || t;
  end;
end $$;

-- Deshacer esa edición no puede devolver «[clave quitada]» al contenido: se salta el campo y avisa.
do $$ declare r jsonb; begin
  r := deshacer(array[prueba279.ultimo('a4900000-0000-0000-0000-0000000000c1', 'editar')]);
  assert (r ->> 'ok')::boolean and jsonb_array_length(r -> 'saltados') = 0, 'una edición cuyo antes no tiene claves se deshace sin avisar: ' || r::text;
  assert (select contenido from nodos where id = 'a4900000-0000-0000-0000-0000000000c1') = 'primera versión', 'deshacer no devolvió el contenido';
  -- Ahora al revés: deshacer el deshacer volvería a poner la clave, que está tapada.
  r := deshacer(array[(select max(id) from historial where fila = 'a4900000-0000-0000-0000-0000000000c1')]);
  assert (select tapados from historial where id = (select max(id) from historial where fila = 'a4900000-0000-0000-0000-0000000000c1' and deshace is not null)) = '{contenido}',
    'el deshacer tiene la clave en su antes: tapados debería ser {contenido}';
  assert jsonb_array_length(r -> 'saltados') = 1, 'deshacer hacia un valor tapado debería avisar: ' || r::text;
  assert (select contenido from nodos where id = 'a4900000-0000-0000-0000-0000000000c1') = 'primera versión', 'se devolvió un valor tapado';
  assert (select contenido from nodos where id = 'a4900000-0000-0000-0000-0000000000c1') not like '%clave quitada%', '«[clave quitada]» llegó a la nota';
end $$;

-- 3b. Lo propio no se puede falsificar desde afuera ---------------------------------------------------------------
create temp table antes_falso as select creado_quien, creado_canal, ediciones, editado_quien, archivado_en, (select count(*) from historial) as n
  from nodos where id = 'a4900000-0000-0000-0000-0000000000c2';
update nodos set creado_quien = 'cliente:otro', creado_canal = 'falso', ediciones = 99, editado_quien = 'falso', archivado_en = now()
 where id = 'a4900000-0000-0000-0000-0000000000c2';
update nodos set creado_quien = 'cliente:otro', estado = 'En curso' where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ declare n record; a record; begin
  select * into a from antes_falso;
  select * into n from nodos where id = 'a4900000-0000-0000-0000-0000000000c2';
  assert n.creado_quien = a.creado_quien and n.creado_canal = a.creado_canal, 'se pudo falsificar quién creó el nodo';
  assert n.ediciones = a.ediciones + 1, 'se pudo falsificar ediciones: ' || n.ediciones;
  assert n.editado_quien = 'sesion:ses-web', 'se pudo falsificar editado_quien';
  assert n.archivado_en is null, 'se pudo falsificar archivado_en';
  assert (select count(*) from historial) = a.n + 1, 'solo el cambio de estado debería anotarse';
end $$;
update nodos set estado = 'Hecho' where id = 'a4900000-0000-0000-0000-0000000000c2';

-- 4. Abrir no es un cambio ------------------------------------------------------------------------------------------
create temp table antes_abrir as
  select actualizado_en, ediciones, (select count(*) from historial) as n from nodos where id = 'a4900000-0000-0000-0000-0000000000c1';
select marcar_abierto('a4900000-0000-0000-0000-0000000000c1');
do $$ declare n record; a record; begin
  select * into a from antes_abrir;
  select * into n from nodos where id = 'a4900000-0000-0000-0000-0000000000c1';
  assert n.abierto_en is not null, 'marcar_abierto no llenó abierto_en';
  assert n.actualizado_en = a.actualizado_en, 'abrir cambió actualizado_en';
  assert n.ediciones = a.ediciones, 'abrir contó como edición';
  assert (select count(*) from historial) = a.n, 'abrir quedó en el historial';
end $$;

-- 5. Deshacer una edición, y los conflictos --------------------------------------------------------------------------
update nodos set titulo = 'Pintar la reja' where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ declare id1 bigint; r jsonb; begin
  id1 := prueba279.ultimo('a4900000-0000-0000-0000-0000000000c2', 'editar');
  r := deshacer(array[id1]);
  assert (r ->> 'ok')::boolean and (r ->> 'deshechos')::int = 1, 'deshacer una edición falló: ' || r::text;
  assert (select titulo from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') = 'Pintar', 'deshacer no devolvió el título';
  assert exists (select 1 from historial where deshace = id1 and accion = 'editar'), 'el deshacer debería quedar anotado con deshace';
end $$;

update nodos set titulo = 'Pintar A' where id = 'a4900000-0000-0000-0000-0000000000c2';
update nodos set titulo = 'Pintar B' where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ declare id1 bigint; r jsonb; begin
  select id into id1 from historial where fila = 'a4900000-0000-0000-0000-0000000000c2' and despues ->> 'titulo' = 'Pintar A';
  r := deshacer(array[id1]);
  assert not (r ->> 'ok')::boolean and jsonb_array_length(r -> 'conflictos') = 1, 'un cambio posterior debería dar conflicto: ' || r::text;
  assert (select titulo from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') = 'Pintar B', 'con conflicto no se debería tocar nada';
  r := deshacer(array[id1], true);
  assert (r ->> 'ok')::boolean, 'forzar debería deshacer igual: ' || r::text;
  assert (select titulo from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') = 'Pintar', 'forzar no devolvió el título de antes';
end $$;

-- 6. Borrar un nodo con una conexión y un registro, y deshacer la tanda entera (vuelven los mismos ids) ----------------
insert into nodos (id, tipo_id, titulo, padre_id) select 'a4900000-0000-0000-0000-0000000000d1', id, 'Limonero', 'a4900000-0000-0000-0000-0000000000b0' from tipos where clave = 'nota' and owner_id is null;
insert into conexiones (id, origen_id, relacion, destino_id)
  values ('a4900000-0000-0000-0000-0000000000e1', 'a4900000-0000-0000-0000-0000000000d1', 'relacionado_con', 'a4900000-0000-0000-0000-0000000000c1');
insert into registros (id, clase, titulo, nodo_id) values ('a4900000-0000-0000-0000-0000000000f1', 'riego', 'Regar', 'a4900000-0000-0000-0000-0000000000d1');
do $$ begin
  assert prueba279.ultimo('a4900000-0000-0000-0000-0000000000e1', 'conectar') is not null, 'conectar no quedó en el historial';
  assert (select otro_id from historial where fila = 'a4900000-0000-0000-0000-0000000000e1') = 'a4900000-0000-0000-0000-0000000000c1', 'conectar: falta otro_id';
  assert (select titulo from historial where fila = 'a4900000-0000-0000-0000-0000000000f1' and accion = 'crear') = 'Limonero',
    'un registro debería mostrar el título de su nodo';
end $$;
delete from nodos where id = 'a4900000-0000-0000-0000-0000000000d1';
do $$ declare t bigint; ids bigint[]; r jsonb; begin
  select tanda into t from historial where fila = 'a4900000-0000-0000-0000-0000000000d1' and accion = 'borrar';
  select array_agg(id order by id) into ids from historial where tanda = t;
  assert cardinality(ids) = 3, 'borrar el nodo debería dejar 3 cambios en la misma tanda (nodo, conexión, registro), deja ' || cardinality(ids);
  assert exists (select 1 from historial where tanda = t and tabla = 'conexiones' and accion = 'desconectar'), 'falta la conexión borrada en cascada';
  assert exists (select 1 from historial where tanda = t and tabla = 'registros' and accion = 'editar' and antes ->> 'nodo_id' = 'a4900000-0000-0000-0000-0000000000d1'),
    'falta el registro que quedó sin nodo';
  r := deshacer(ids);
  assert (r ->> 'ok')::boolean and (r ->> 'deshechos')::int = 3, 'deshacer el borrado falló: ' || r::text;
  assert exists (select 1 from nodos where id = 'a4900000-0000-0000-0000-0000000000d1' and titulo = 'Limonero'), 'el nodo no volvió con el mismo id';
  assert exists (select 1 from conexiones where id = 'a4900000-0000-0000-0000-0000000000e1'), 'la conexión no volvió con el mismo id';
  assert (select nodo_id from registros where id = 'a4900000-0000-0000-0000-0000000000f1') = 'a4900000-0000-0000-0000-0000000000d1', 'el registro no volvió a su nodo';
  assert (select creado_quien from nodos where id = 'a4900000-0000-0000-0000-0000000000d1') = 'sesion:ses-web', 'al volver, el nodo debería conservar quién lo creó';
end $$;

-- Deshacer el mismo borrado otra vez: ya existe, no cuenta como hecho.
do $$ declare r jsonb; begin
  r := deshacer(array[prueba279.ultimo('a4900000-0000-0000-0000-0000000000d1', 'borrar')], true);
  assert (r ->> 'deshechos')::int = 0 and r -> 'saltados' @> '[{"motivo": "ya existe"}]', 'restaurar algo que ya existe no debería contar: ' || r::text;
end $$;

-- Desactivar una conexión (valido_hasta) se anota como «desconectar».
update conexiones set valido_hasta = now() where id = 'a4900000-0000-0000-0000-0000000000e1';
do $$ begin
  assert (select accion from historial where id = (select max(id) from historial where fila = 'a4900000-0000-0000-0000-0000000000e1')) = 'desconectar',
    'desactivar una conexión debería ser «desconectar»';
end $$;

-- Deshacer la creación de una carpeta que ya tiene cosas adentro: no se borra, se avisa (sin error).
do $$ declare r jsonb; begin
  r := deshacer(array[prueba279.ultimo('a4900000-0000-0000-0000-0000000000b0', 'crear')], true);
  assert (r ->> 'ok')::boolean and (r ->> 'deshechos')::int = 0 and r -> 'saltados' @> '[{"motivo": "tiene cosas adentro"}]',
    'deshacer una carpeta con cosas adentro debería avisar: ' || r::text;
  assert exists (select 1 from nodos where id = 'a4900000-0000-0000-0000-0000000000b0'), 'se borró la carpeta';
end $$;

-- Un borrado con claves tapadas no se devuelve (quedaría «[clave quitada]» en la nota), salvo forzando.
insert into nodos (id, tipo_id, titulo, contenido, padre_id) select 'a4900000-0000-0000-0000-0000000000d2', id, 'Router', 'password=abcd1234', 'a4900000-0000-0000-0000-0000000000b0' from tipos where clave = 'nota' and owner_id is null;
delete from nodos where id = 'a4900000-0000-0000-0000-0000000000d2';
do $$ declare r jsonb; begin
  r := deshacer(array[prueba279.ultimo('a4900000-0000-0000-0000-0000000000d2', 'borrar')]);
  assert jsonb_array_length(r -> 'saltados') = 1 and not exists (select 1 from nodos where id = 'a4900000-0000-0000-0000-0000000000d2'),
    'un borrado con claves tapadas no debería volver sin forzar: ' || r::text;
end $$;

-- 7. Páginas (disposiciones) -----------------------------------------------------------------------------------------
insert into disposiciones (apartado, columnas) values ('hoy', '[{"widgets": ["tu-dia"]}]');
update disposiciones set columnas = '[{"widgets": ["el-tiempo"]}]' where apartado = 'hoy';
do $$ declare r jsonb; begin
  assert prueba279.ultimo('hoy', 'crear') is not null, 'crear una página no quedó en el historial';
  assert (select antes from historial where id = prueba279.ultimo('hoy', 'editar')) = '{"columnas": [{"widgets": ["tu-dia"]}]}'::jsonb,
    'editar una página debería guardar solo columnas (sin «actualizado»)';
  r := deshacer(array[prueba279.ultimo('hoy', 'editar')]);
  assert (select columnas -> 0 -> 'widgets' ->> 0 from disposiciones where apartado = 'hoy') = 'tu-dia', 'deshacer no devolvió la página: ' || r::text;
end $$;

-- 8. Interruptor para migraciones grandes ----------------------------------------------------------------------------
create temp table antes_sin as select (select count(*) from historial) as n, ediciones from nodos where id = 'a4900000-0000-0000-0000-0000000000c1';
set centro.sin_historial = 'on';
update nodos set titulo = 'Ideas (migrado)' where id = 'a4900000-0000-0000-0000-0000000000c1';
reset centro.sin_historial;
do $$ begin
  assert (select count(*) from historial) = (select n from antes_sin), 'con centro.sin_historial se anotó igual';
  assert (select ediciones from nodos where id = 'a4900000-0000-0000-0000-0000000000c1') = (select ediciones from antes_sin), 'con centro.sin_historial se contó la edición';
end $$;

-- 9. Nombres de quién ----------------------------------------------------------------------------------------------
insert into historial_nombres (quien, nombre) values ('sesion:ses-martita', 'Martita');

-- 10. Otra cuenta: no ve, no escribe, no deshace ni olvida lo ajeno ----------------------------------------------------
create temp table id_ajeno as select prueba279.ultimo('a4900000-0000-0000-0000-0000000000c2', 'editar') as id;
select prueba279.como('b4900000-0000-0000-0000-00000000000b', '{"session_id": "ses-b"}');
do $$ declare n int; begin
  select count(*) into n from historial where owner_id = 'a4900000-0000-0000-0000-00000000000a'; assert n = 0, 'otra cuenta ve ' || n || ' cambios ajenos';
  select count(*) into n from historial_nombres; assert n = 0, 'otra cuenta ve nombres ajenos';
  begin
    insert into historial (owner_id, quien, canal, tanda, tabla, fila, accion) values (auth.uid(), 'x', 'x', 1, 'nodos', 'x', 'crear');
    raise exception 'FALLA: se pudo escribir directo en el historial';
  exception when insufficient_privilege then null; end;
  begin
    perform deshacer(array[(select id from id_ajeno)]);
    raise exception 'FALLA: deshizo un cambio ajeno';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  select olvidar_historial(array['a4900000-0000-0000-0000-0000000000c1'::uuid]) into n; assert n = 0, 'otra cuenta olvidó ' || n || ' cambios ajenos';
  -- Su propia página «hoy» (mismo apartado que la de la dueña): deshacer la suya no toca la otra.
  insert into disposiciones (apartado, columnas) values ('hoy', '[{"widgets": ["de-b"]}]');
  update disposiciones set columnas = '[{"widgets": ["de-b-2"]}]' where apartado = 'hoy';
  perform deshacer(array[(select max(id) from historial where fila = 'hoy' and accion = 'editar')]);
  assert (select columnas -> 0 -> 'widgets' ->> 0 from disposiciones where apartado = 'hoy') = 'de-b', 'deshacer la página de otra cuenta falló';
  begin
    perform archivar_historial();
    raise exception 'FALLA: se pudo llamar archivar_historial';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
do $$ begin
  assert (select columnas -> 0 -> 'widgets' ->> 0 from disposiciones where apartado = 'hoy' and owner_id = 'a4900000-0000-0000-0000-00000000000a') = 'tu-dia',
    'deshacer la página de otra cuenta tocó la de la dueña';
  assert not has_table_privilege('anon', 'public.historial', 'select') and not has_table_privilege('anon', 'public.historial_nombres', 'select'),
    'anon no debería poder leer el historial';
  assert not has_table_privilege('authenticated', 'public.historial', 'truncate'), 'authenticated no debería poder vaciar el historial';
  assert not has_function_privilege('anon', 'public.deshacer(bigint[], boolean)', 'execute'), 'anon no debería poder deshacer';
  assert not has_function_privilege('anon', 'public.olvidar_historial(uuid[])', 'execute'), 'anon no debería poder olvidar';
end $$;
set role authenticated;

-- 11. Proyecto compartido: lo que cambia la editora sale en el historial de la dueña, con su autor_id -------------------
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-web"}', '{"x-centro-canal": "web"}');
insert into perfiles (usuario, nombre) values ('duena279', 'Dueña 279');
select prueba279.como('e4900000-0000-0000-0000-00000000000e', '{"session_id": "ses-editora"}', '{"x-centro-canal": "web"}');
insert into perfiles (usuario, nombre) values ('editora279', 'Editora 279');
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-web"}', '{"x-centro-canal": "web"}');
select invitar('a4900000-0000-0000-0000-0000000000b0', 'editora279', 'editor');
select prueba279.como('e4900000-0000-0000-0000-00000000000e', '{"session_id": "ses-editora"}', '{"x-centro-canal": "web"}');
select responder_invitacion('a4900000-0000-0000-0000-0000000000b0', true);
update nodos set estado = 'Por hacer' where id = 'a4900000-0000-0000-0000-0000000000c2';
do $$ declare n int; begin
  select count(*) into n from historial; assert n = 0, 'la editora no debería ver el historial de la dueña, ve ' || n;
end $$;
select prueba279.como('a4900000-0000-0000-0000-00000000000a', '{"session_id": "ses-web"}', '{"x-centro-canal": "web"}');
do $$ declare h public.historial; begin
  select * into h from historial where id = prueba279.ultimo('a4900000-0000-0000-0000-0000000000c2', 'editar');
  assert h.despues = '{"estado": "Por hacer"}'::jsonb, 'el cambio de la editora no salió en el historial de la dueña';
  assert h.owner_id = auth.uid(), 'el cambio de la editora debería ser del historial de la dueña';
  assert h.autor_id = 'e4900000-0000-0000-0000-00000000000e' and h.quien = 'sesion:ses-editora', 'el cambio debería llevar a la editora como autora';
  assert (select editado_por from nodos where id = 'a4900000-0000-0000-0000-0000000000c2') = 'e4900000-0000-0000-0000-00000000000e', 'editado_por debería ser la editora';
end $$;

-- 12. Olvidar: borra de verdad el historial de ese nodo --------------------------------------------------------------
do $$ declare n int; begin
  select olvidar_historial(array['a4900000-0000-0000-0000-0000000000c1'::uuid]) into n;
  assert n > 0, 'olvidar no borró nada';
  select count(*) into n from historial where nodo_id = 'a4900000-0000-0000-0000-0000000000c1' or otro_id = 'a4900000-0000-0000-0000-0000000000c1';
  assert n = 0, 'después de olvidar quedan ' || n || ' cambios';
  select count(*) into n from historial where nodo_id = 'a4900000-0000-0000-0000-0000000000c2'; assert n > 0, 'olvidar borró lo de otro nodo';
end $$;

-- 13. Archivar lo de más de 6 meses (lo corre pg_cron, no las cuentas) ----------------------------------------------
reset role;
update historial set cuando = now() - interval '7 months' where id = (select min(id) from historial where owner_id = 'a4900000-0000-0000-0000-00000000000a');
do $$ begin
  assert archivar_historial() >= 1, 'archivar_historial no archivó lo viejo';
  assert (select archivado from historial where id = (select min(id) from historial where owner_id = 'a4900000-0000-0000-0000-00000000000a')), 'lo viejo no quedó archivado';
  assert not (select archivado from historial where id = (select max(id) from historial where owner_id = 'a4900000-0000-0000-0000-00000000000a')), 'se archivó algo reciente';
end $$;

drop schema prueba279 cascade;
