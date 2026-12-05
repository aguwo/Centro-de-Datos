-- Prueba del paso 159: conexiones en proyectos compartidos (dueña, editora, lector y extraño).
-- Se corre con tests/probar_bd.sh
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.miembros from authenticated;
insert into auth.users (id) values
  ('d1000000-0000-0000-0000-00000000000d'), ('e1000000-0000-0000-0000-00000000000e'),
  ('11000000-0000-0000-0000-000000000001'), ('f1000000-0000-0000-0000-00000000000f');

set role authenticated;
set request.jwt.claim.sub = 'e1000000-0000-0000-0000-00000000000e';
insert into perfiles (usuario) values ('editora2');
insert into nodos (id, tipo_id, titulo) select 'e1000000-0000-0000-0000-0000000000a1', id, 'Nota privada de la editora' from tipos where clave = 'nota' and owner_id is null;
set request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
insert into perfiles (usuario) values ('lector2');
insert into nodos (id, tipo_id, titulo) select '11000000-0000-0000-0000-0000000000a1', id, 'Nota privada del lector' from tipos where clave = 'nota' and owner_id is null;
set request.jwt.claim.sub = 'f1000000-0000-0000-0000-00000000000f';
insert into nodos (id, tipo_id, titulo) select 'f1000000-0000-0000-0000-0000000000a1', id, 'Nota del extraño' from tipos where clave = 'nota' and owner_id is null;

set request.jwt.claim.sub = 'd1000000-0000-0000-0000-00000000000d';
insert into nodos (id, tipo_id, titulo) select 'd1000000-0000-0000-0000-0000000000a0', id, 'Área' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd1000000-0000-0000-0000-0000000000b0', id, 'Proyecto', 'd1000000-0000-0000-0000-0000000000a0' from tipos where clave = 'proyecto' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd1000000-0000-0000-0000-0000000000b1', id, 'Tarea 1', 'd1000000-0000-0000-0000-0000000000b0' from tipos where clave = 'tarea' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd1000000-0000-0000-0000-0000000000b2', id, 'Tarea 2', 'd1000000-0000-0000-0000-0000000000b0' from tipos where clave = 'tarea' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd1000000-0000-0000-0000-0000000000c0', id, 'Privado de la dueña', 'd1000000-0000-0000-0000-0000000000a0' from tipos where clave = 'nota' and owner_id is null;
select invitar('d1000000-0000-0000-0000-0000000000b0', 'editora2', 'editor');
select invitar('d1000000-0000-0000-0000-0000000000b0', 'lector2', 'lector');
-- La dueña conecta una tarea del proyecto con algo suyo de afuera: solo ella la ve.
insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'relacionado_con', 'd1000000-0000-0000-0000-0000000000c0');
set request.jwt.claim.sub = 'e1000000-0000-0000-0000-00000000000e';
select responder_invitacion('d1000000-0000-0000-0000-0000000000b0', true);
set request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
select responder_invitacion('d1000000-0000-0000-0000-0000000000b0', true);

-- La editora: una conexión dentro del proyecto (es del proyecto) y otra hacia algo suyo (solo de ella).
set request.jwt.claim.sub = 'e1000000-0000-0000-0000-00000000000e';
insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'bloqueado_por', 'd1000000-0000-0000-0000-0000000000b2');
insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b2', 'trata_sobre', 'e1000000-0000-0000-0000-0000000000a1');
do $$ declare r record; n int; begin
  select owner_id, compartido_en, creado_por into r from conexiones where relacion = 'bloqueado_por';
  assert r.owner_id = 'd1000000-0000-0000-0000-00000000000d', 'la conexión dentro del proyecto debería ser de la dueña';
  assert r.compartido_en = 'd1000000-0000-0000-0000-0000000000b0', 'la conexión dentro del proyecto debería ser del proyecto';
  assert r.creado_por = 'e1000000-0000-0000-0000-00000000000e', 'creado_por debería ser la editora';
  select owner_id, compartido_en into r from conexiones where relacion = 'trata_sobre';
  assert r.owner_id = 'e1000000-0000-0000-0000-00000000000e' and r.compartido_en is null, 'la conexión hacia afuera debería ser solo de la editora';
  select count(*) into n from conexiones; assert n = 2, 'la editora debería ver 2 conexiones (no la privada de la dueña), ve ' || n;
  -- No puede conectar con algo de un extraño, ni con lo privado de la dueña.
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'usa', 'f1000000-0000-0000-0000-0000000000a1');
    raise exception 'FALLA: la editora conectó con algo de un extraño';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'usa', 'd1000000-0000-0000-0000-0000000000c0');
    raise exception 'FALLA: la editora conectó con lo privado de la dueña';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  -- Ni quedarse con una conexión del proyecto.
  begin
    update conexiones set owner_id = auth.uid() where relacion = 'bloqueado_por';
    raise exception 'FALLA: la editora se quedó con una conexión del proyecto';
  exception when raise_exception or insufficient_privilege then if sqlerrm like 'FALLA%' then raise; end if; end;
  -- pertenece_a sigue sin existir.
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b2', 'pertenece_a', 'd1000000-0000-0000-0000-0000000000b0');
    raise exception 'FALLA: se creó un pertenece_a';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
end $$;

-- El lector ve la del proyecto, no las privadas, y no conecta nada.
set request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
do $$ declare n int; begin
  select count(*) into n from conexiones; assert n = 1, 'el lector debería ver 1 conexión (la del proyecto), ve ' || n;
  update conexiones set valido_hasta = now() where relacion = 'bloqueado_por';
  get diagnostics n = row_count; assert n = 0, 'el lector quitó una conexión';
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b2', 'relacionado_con', 'd1000000-0000-0000-0000-0000000000b1');
    raise exception 'FALLA: el lector conectó dentro del proyecto';
  exception when insufficient_privilege then null; end;
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'relacionado_con', '11000000-0000-0000-0000-0000000000a1');
    raise exception 'FALLA: el lector conectó el proyecto con algo suyo';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
end $$;

-- La dueña ve la del proyecto y su privada, no la privada de la editora. El extraño, nada.
set request.jwt.claim.sub = 'd1000000-0000-0000-0000-00000000000d';
do $$ declare n int; begin
  select count(*) into n from conexiones; assert n = 2, 'la dueña debería ver 2 conexiones, ve ' || n;
  select count(*) into n from conexiones where relacion = 'trata_sobre'; assert n = 0, 'la dueña ve la conexión privada de la editora';
end $$;
set request.jwt.claim.sub = 'f1000000-0000-0000-0000-00000000000f';
do $$ declare n int; begin
  select count(*) into n from conexiones; assert n = 0, 'el extraño ve ' || n || ' conexiones';
end $$;

-- La editora quita la conexión del proyecto (queda como historia) y la vuelve a poner.
set request.jwt.claim.sub = 'e1000000-0000-0000-0000-00000000000e';
update conexiones set valido_hasta = now() where relacion = 'bloqueado_por';
insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'bloqueado_por', 'd1000000-0000-0000-0000-0000000000b2')
  on conflict (origen_id, relacion, destino_id) do update set valido_hasta = null;
do $$ declare n int; begin
  select count(*) into n from conexiones where relacion = 'bloqueado_por' and valido_hasta is null; assert n = 1, 'no se pudo volver a poner la conexión';
end $$;

-- La dueña saca la Tarea 2 del proyecto: la conexión del proyecto pasa a ser solo suya y la privada de la editora se borra.
set request.jwt.claim.sub = 'd1000000-0000-0000-0000-00000000000d';
update nodos set padre_id = 'd1000000-0000-0000-0000-0000000000a0' where id = 'd1000000-0000-0000-0000-0000000000b2';
set request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
do $$ declare n int; begin
  select count(*) into n from conexiones; assert n = 0, 'el lector sigue viendo una conexión hacia algo que salió del proyecto';
end $$;
reset role;
do $$ declare n int; begin
  select count(*) into n from conexiones where owner_id = 'e1000000-0000-0000-0000-00000000000e'; assert n = 0, 'quedó la conexión privada de la editora hacia algo que salió';
  select count(*) into n from conexiones where relacion = 'bloqueado_por' and compartido_en is null and owner_id = 'd1000000-0000-0000-0000-00000000000d';
  assert n = 1, 'la conexión del proyecto debería quedar solo de la dueña';
end $$;

-- La devuelve; la editora hace otra privada y sale: su privada se borra, la del proyecto queda.
set role authenticated;
set request.jwt.claim.sub = 'd1000000-0000-0000-0000-00000000000d';
update nodos set padre_id = 'd1000000-0000-0000-0000-0000000000b0' where id = 'd1000000-0000-0000-0000-0000000000b2';
set request.jwt.claim.sub = 'e1000000-0000-0000-0000-00000000000e';
insert into conexiones (origen_id, relacion, destino_id) values ('d1000000-0000-0000-0000-0000000000b1', 'trata_sobre', 'e1000000-0000-0000-0000-0000000000a1');
do $$ declare n int; begin
  select count(*) into n from conexiones where compartido_en is not null; assert n = 1, 'al volver, la conexión debería ser del proyecto otra vez';
end $$;
select quitar_miembro('d1000000-0000-0000-0000-0000000000b0', 'e1000000-0000-0000-0000-00000000000e');
reset role;
do $$ declare n int; begin
  select count(*) into n from conexiones where owner_id = 'e1000000-0000-0000-0000-00000000000e'; assert n = 0, 'al salir quedó la conexión privada de la editora';
  select count(*) into n from conexiones where relacion = 'bloqueado_por' and owner_id = 'd1000000-0000-0000-0000-00000000000d'; assert n = 1, 'al salir la editora se perdió la conexión del proyecto';
end $$;

delete from auth.users where id in ('d1000000-0000-0000-0000-00000000000d', 'e1000000-0000-0000-0000-00000000000e',
  '11000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-00000000000f');
select 'PRUEBAS DE CONEXIONES COMPARTIDAS PASARON' as resultado;
