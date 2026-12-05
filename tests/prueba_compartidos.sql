-- Prueba del paso 156: perfiles y proyectos compartidos (dueño, editor, lector y un extraño).
-- Se corre con tests/probar_bd.sh
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.miembros from authenticated; -- como en Supabase: se cambia solo con las funciones
insert into auth.users (id) values
  ('d0000000-0000-0000-0000-00000000000d'), ('e0000000-0000-0000-0000-00000000000e'),
  ('10000000-0000-0000-0000-000000000001'), ('f0000000-0000-0000-0000-00000000000f');

set role authenticated;

-- Cada uno se hace su perfil.
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
insert into perfiles (usuario, nombre) values ('duena', 'Dueña');
set request.jwt.claim.sub = 'e0000000-0000-0000-0000-00000000000e';
insert into perfiles (usuario, nombre) values ('editora', 'Editora');
-- La editora tiene su propio tipo «tarea» (personalizado): lo que cree en el proyecto igual debe quedar con un tipo de la dueña.
insert into tipos (id, owner_id, clave, nombre, contiene) values ('e0000000-0000-0000-0000-0000000000f1', auth.uid(), 'tarea', 'Mi tarea', '{}');
insert into nodos (id, tipo_id, titulo) values ('e0000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-0000000000f1', 'Tarea privada de la editora');
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
insert into perfiles (usuario, nombre) values ('lector', 'Lector');
set request.jwt.claim.sub = 'f0000000-0000-0000-0000-00000000000f';
insert into perfiles (usuario, nombre) values ('extrano', 'Extraño');

-- La dueña: un área, un proyecto con una tarea y una nota, y una tarea privada fuera del proyecto.
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
insert into nodos (id, tipo_id, titulo) select 'd0000000-0000-0000-0000-0000000000a0', id, 'Personal' from tipos where clave = 'area' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000b0', id, 'Feria de ciencias', 'd0000000-0000-0000-0000-0000000000a0' from tipos where clave = 'proyecto' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000b1', id, 'Comprar materiales', 'd0000000-0000-0000-0000-0000000000b0' from tipos where clave = 'tarea' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000b2', id, 'Ideas', 'd0000000-0000-0000-0000-0000000000b0' from tipos where clave = 'nota' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000c0', id, 'Pagar el arriendo', 'd0000000-0000-0000-0000-0000000000a0' from tipos where clave = 'tarea' and owner_id is null;
create temp table antes as select actualizado_en from nodos where id = 'd0000000-0000-0000-0000-0000000000b1';
grant select on antes to authenticated;

do $$ declare n int; begin
  -- Sin compartir, la dueña no ve el perfil de nadie, pero lo encuentra por su @usuario exacto.
  select count(*) into n from perfiles; assert n = 1, 'sin compartir, la dueña debería ver solo su perfil, ve ' || n;
  select count(*) into n from buscar_perfil('@Editora'); assert n = 1, 'buscar_perfil debería encontrar a @editora';
  select count(*) into n from buscar_perfil('edit'); assert n = 0, 'buscar_perfil no busca por pedazos';
  begin
    perform invitar('d0000000-0000-0000-0000-0000000000a0', 'editora', 'editor');
    raise exception 'FALLA: se compartió un área';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  begin
    perform invitar('d0000000-0000-0000-0000-0000000000b0', 'nadie_aqui', 'editor');
    raise exception 'FALLA: se invitó a un usuario que no existe';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  -- propagar_compartido no se puede llamar desde afuera.
  begin
    perform propagar_compartido('d0000000-0000-0000-0000-0000000000c0', 'd0000000-0000-0000-0000-0000000000b0');
    raise exception 'FALLA: se pudo llamar propagar_compartido';
  exception when insufficient_privilege then null; end;
end $$;

-- La dueña invita: editora como editor, lector como lector.
select invitar('d0000000-0000-0000-0000-0000000000b0', '@editora', 'editor');
select invitar('d0000000-0000-0000-0000-0000000000b0', 'lector', 'lector');

-- El extraño no puede invitar a un proyecto ajeno.
set request.jwt.claim.sub = 'f0000000-0000-0000-0000-00000000000f';
do $$ begin
  begin
    perform invitar('d0000000-0000-0000-0000-0000000000b0', 'extrano', 'editor');
    raise exception 'FALLA: el extraño se invitó solo';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
end $$;

-- La editora, antes de aceptar, no ve nada del proyecto, pero sí la invitación.
set request.jwt.claim.sub = 'e0000000-0000-0000-0000-00000000000e';
do $$ declare n int; t text; begin
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 0, 'invitada sin aceptar ve ' || n || ' nodos';
  select titulo into t from mis_invitaciones(); assert t = 'Feria de ciencias', 'la invitación debería traer el título, trae ' || coalesce(t, 'nada');
  begin
    insert into miembros (proyecto_id, usuario_id, rol, aceptado) values ('d0000000-0000-0000-0000-0000000000b0', auth.uid(), 'editor', true);
    raise exception 'FALLA: la editora se agregó sola a miembros';
  exception when insufficient_privilege then null; end;
end $$;
select responder_invitacion('d0000000-0000-0000-0000-0000000000b0', true);

do $$ declare n int; begin
  -- Ve el proyecto, su tarea y su nota; no el área ni lo privado de la dueña.
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 3, 'la editora debería ver 3 nodos de la dueña, ve ' || n;
  select count(*) into n from nodos where id in ('d0000000-0000-0000-0000-0000000000a0', 'd0000000-0000-0000-0000-0000000000c0');
  assert n = 0, 'la editora ve lo privado de la dueña';
  select count(*) into n from perfiles; assert n >= 3, 'la editora debería ver los perfiles del proyecto, ve ' || n;
  select count(*) into n from miembros_de('d0000000-0000-0000-0000-0000000000b0'); assert n = 3, 'miembros_de debería dar 3 (dueña, editora, lector), da ' || n;
end $$;
-- Compartir no cuenta como editar: la tarea de la dueña no cambió su actualizado_en.
do $$ begin
  assert (select actualizado_en from nodos where id = 'd0000000-0000-0000-0000-0000000000b1') = (select actualizado_en from antes),
    'compartir le cambió actualizado_en a la tarea';
end $$;

-- La editora trabaja: crea una tarea (con su tipo propio), cambia otra, se la asigna, y borra la suya.
insert into nodos (id, tipo_id, titulo, padre_id) values
  ('e0000000-0000-0000-0000-0000000000b3', 'e0000000-0000-0000-0000-0000000000f1', 'Armar el stand', 'd0000000-0000-0000-0000-0000000000b0');
update nodos set estado = 'En curso', asignado_a = auth.uid() where id = 'd0000000-0000-0000-0000-0000000000b1';
do $$ declare r record; n int; begin
  select nodos.owner_id, compartido_en, creado_por, t.owner_id as tipo_de into r
  from nodos join tipos t on t.id = nodos.tipo_id where nodos.id = 'e0000000-0000-0000-0000-0000000000b3';
  assert r.owner_id = 'd0000000-0000-0000-0000-00000000000d', 'lo creado en el proyecto debería ser de la dueña';
  assert r.compartido_en = 'd0000000-0000-0000-0000-0000000000b0', 'lo creado en el proyecto debería quedar compartido';
  assert r.creado_por = 'e0000000-0000-0000-0000-00000000000e', 'creado_por debería ser la editora';
  assert r.tipo_de is null, 'el tipo propio de la editora debería pasar a la plantilla';
  select count(*) into n from nodos where id = 'd0000000-0000-0000-0000-0000000000b1' and estado = 'En curso'; assert n = 1, 'la editora no pudo cambiar la tarea';

  -- Lo que no puede hacer.
  begin
    delete from nodos where id = 'd0000000-0000-0000-0000-0000000000b0';
    get diagnostics n = row_count; if n > 0 then raise exception 'FALLA: la editora borró el proyecto'; end if;
  end;
  begin
    update nodos set padre_id = null where id = 'd0000000-0000-0000-0000-0000000000b0';
    raise exception 'FALLA: la editora movió el proyecto';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  begin
    update nodos set owner_id = auth.uid() where id = 'd0000000-0000-0000-0000-0000000000b1';
    raise exception 'FALLA: la editora se quedó con una tarea de la dueña';
  exception when raise_exception or insufficient_privilege then if sqlerrm like 'FALLA%' then raise; end if; end;
  begin
    update nodos set padre_id = 'e0000000-0000-0000-0000-0000000000a1' where id = 'd0000000-0000-0000-0000-0000000000b1';
    raise exception 'FALLA: la editora sacó una tarea del proyecto a lo suyo';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  -- Marcar lo suyo como parte del proyecto no sirve: la base lo recalcula desde la carpeta.
  update nodos set compartido_en = 'd0000000-0000-0000-0000-0000000000b0' where id = 'e0000000-0000-0000-0000-0000000000a1';
  select count(*) into n from nodos where id = 'e0000000-0000-0000-0000-0000000000a1' and compartido_en is null;
  assert n = 1, 'la editora pudo marcar su nodo privado como compartido';
  -- Los tipos propios de la dueña se leen (sus tareas los usan), los de un extraño no.
  select count(*) into n from tipos where owner_id = 'f0000000-0000-0000-0000-00000000000f'; assert n = 0, 'la editora ve tipos del extraño';
end $$;
delete from nodos where id = 'e0000000-0000-0000-0000-0000000000b3';

-- El lector: ve, pero no cambia ni crea nada.
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select responder_invitacion('d0000000-0000-0000-0000-0000000000b0', true);
do $$ declare n int; begin
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 3, 'el lector debería ver 3 nodos, ve ' || n;
  update nodos set titulo = 'hackeado' where id = 'd0000000-0000-0000-0000-0000000000b1';
  get diagnostics n = row_count; assert n = 0, 'el lector cambió una tarea';
  delete from nodos where id = 'd0000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count; assert n = 0, 'el lector borró una nota';
  begin
    insert into nodos (tipo_id, titulo, padre_id) select id, 'Del lector', 'd0000000-0000-0000-0000-0000000000b0' from tipos where clave = 'nota' and owner_id is null;
    raise exception 'FALLA: el lector creó una nota';
  exception when insufficient_privilege then null; end;
  begin
    perform invitar('d0000000-0000-0000-0000-0000000000b0', 'extrano', 'editor');
    raise exception 'FALLA: el lector invitó a alguien';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
  begin
    perform quitar_miembro('d0000000-0000-0000-0000-0000000000b0', 'e0000000-0000-0000-0000-00000000000e');
    raise exception 'FALLA: el lector sacó a la editora';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
end $$;

-- El extraño no ve nada: ni nodos, ni miembros, ni perfiles.
set request.jwt.claim.sub = 'f0000000-0000-0000-0000-00000000000f';
do $$ declare n int; begin
  select count(*) into n from nodos;    assert n = 0, 'el extraño ve ' || n || ' nodos';
  select count(*) into n from miembros; assert n = 0, 'el extraño ve miembros';
  select count(*) into n from miembros_de('d0000000-0000-0000-0000-0000000000b0'); assert n = 0, 'miembros_de le contesta al extraño';
  select count(*) into n from perfiles; assert n = 1, 'el extraño ve perfiles ajenos';
  select count(*) into n from tipos where owner_id = 'd0000000-0000-0000-0000-00000000000d'; assert n = 0, 'el extraño ve tipos de la dueña';
end $$;

-- La dueña mete algo privado al proyecto (se comparte con todo lo de adentro) y lo vuelve a sacar.
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000d0', id, 'Subproyecto', 'd0000000-0000-0000-0000-0000000000a0' from tipos where clave = 'proyecto' and owner_id is null;
insert into nodos (id, tipo_id, titulo, padre_id) select 'd0000000-0000-0000-0000-0000000000d1', id, 'Tarea del sub', 'd0000000-0000-0000-0000-0000000000d0' from tipos where clave = 'tarea' and owner_id is null;
update nodos set padre_id = 'd0000000-0000-0000-0000-0000000000b0' where id = 'd0000000-0000-0000-0000-0000000000d0';
do $$ declare n int; begin
  select count(*) into n from nodos where compartido_en = 'd0000000-0000-0000-0000-0000000000b0'; assert n = 5, 'al meter el subproyecto deberían quedar 5 compartidos, hay ' || n;
  begin
    perform invitar('d0000000-0000-0000-0000-0000000000d0', 'extrano', 'editor');
    raise exception 'FALLA: se compartió un proyecto dentro de otro compartido';
  exception when raise_exception then if sqlerrm like 'FALLA%' then raise; end if; end;
end $$;
set request.jwt.claim.sub = 'e0000000-0000-0000-0000-00000000000e';
do $$ declare n int; begin
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 5, 'la editora debería ver 5 nodos con el subproyecto, ve ' || n;
end $$;
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
update nodos set padre_id = 'd0000000-0000-0000-0000-0000000000a0' where id = 'd0000000-0000-0000-0000-0000000000d0';
set request.jwt.claim.sub = 'e0000000-0000-0000-0000-00000000000e';
do $$ declare n int; begin
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 3, 'al sacar el subproyecto la editora debería volver a ver 3, ve ' || n;
end $$;

-- La editora sale; la dueña saca al lector (el último): el proyecto deja de ser compartido. La tarea que cambió la editora se queda.
select quitar_miembro('d0000000-0000-0000-0000-0000000000b0', 'e0000000-0000-0000-0000-00000000000e');
do $$ declare n int; begin
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 0, 'la editora salió y sigue viendo ' || n;
end $$;
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
select quitar_miembro('d0000000-0000-0000-0000-0000000000b0', '10000000-0000-0000-0000-000000000001');
do $$ declare n int; begin
  select count(*) into n from nodos where compartido_en is not null; assert n = 0, 'sin miembros quedaron ' || n || ' nodos compartidos';
  select count(*) into n from nodos where id = 'd0000000-0000-0000-0000-0000000000b1' and estado = 'En curso'; assert n = 1, 'se perdió el cambio de la editora';
end $$;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
do $$ declare n int; begin
  select count(*) into n from nodos; assert n = 0, 'el lector sacado sigue viendo ' || n;
end $$;

-- Limpieza: borrar las cuentas se lleva todo.
reset role;
drop table antes;
delete from auth.users where id in ('d0000000-0000-0000-0000-00000000000d', 'e0000000-0000-0000-0000-00000000000e',
  '10000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-00000000000f');
select 'PRUEBAS DE PROYECTOS COMPARTIDOS PASARON' as resultado;
