-- Prueba del paso 147: una cuenta no puede apuntar a lo de otra (aunque sepa su id), y lo propio sigue funcionando.
-- Se corre con tests/probar_bd.sh
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users (id) values ('aaaaaaaa-0000-0000-0000-00000000000a'), ('bbbbbbbb-0000-0000-0000-00000000000b');

set role authenticated;

-- A: un tipo propio, una cuenta bancaria, una categoría y un hábito con su registro.
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-00000000000a';
insert into tipos (id, owner_id, clave, nombre) values ('aaaaaaaa-0000-0000-0000-0000000000f1', auth.uid(), 'diario_a', 'Diario de A');
insert into nodos (id, tipo_id, titulo) select 'aaaaaaaa-0000-0000-0000-0000000000c1', id, 'Cuenta de A' from tipos where clave = 'cuenta' and owner_id is null;
insert into nodos (id, tipo_id, titulo) select 'aaaaaaaa-0000-0000-0000-0000000000c2', id, 'Comida' from tipos where clave = 'categoria' and owner_id is null;
insert into nodos (id, tipo_id, titulo) values ('aaaaaaaa-0000-0000-0000-0000000000c3', 'aaaaaaaa-0000-0000-0000-0000000000f1', 'Entrada secreta');
-- Lo normal de A sigue andando: su propio tipo, sus registros y sus conexiones.
insert into registros (clase, valor, nodo_id, otro_id) values ('gasto', 5000, 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c2');
insert into conexiones (origen_id, relacion, destino_id) values ('aaaaaaaa-0000-0000-0000-0000000000c3', 'trata_sobre', 'aaaaaaaa-0000-0000-0000-0000000000c1');
update conexiones set valido_hasta = now() where origen_id = 'aaaaaaaa-0000-0000-0000-0000000000c3';

-- B: un nodo propio desde donde intentar los cruces.
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-00000000000b';
insert into nodos (id, tipo_id, titulo) select 'bbbbbbbb-0000-0000-0000-0000000000c1', id, 'Tarea de B' from tipos where clave = 'tarea' and owner_id is null;

do $$ declare n int; begin
  -- B no ve nada de A.
  select count(*) into n from nodos where owner_id <> auth.uid(); assert n = 0, 'B ve ' || n || ' nodos de A';
  select count(*) into n from tipos where clave = 'diario_a';     assert n = 0, 'B ve el tipo privado de A';
  select count(*) into n from registros where owner_id <> auth.uid(); assert n = 0, 'B ve registros de A';

  -- Y no puede apuntar a nada de A, aunque sepa los ids.
  begin
    insert into registros (clase, valor, nodo_id) values ('gasto', 1, 'aaaaaaaa-0000-0000-0000-0000000000c1');
    raise exception 'FALLA: un registro de B apuntó a la cuenta de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    insert into registros (clase, valor, otro_id) values ('gasto', 1, 'aaaaaaaa-0000-0000-0000-0000000000c2');
    raise exception 'FALLA: el otro_id de un registro de B apuntó a la categoría de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    insert into nodos (tipo_id, titulo) values ('aaaaaaaa-0000-0000-0000-0000000000f1', 'Copiona');
    raise exception 'FALLA: B creó un nodo con el tipo privado de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    update nodos set tipo_id = 'aaaaaaaa-0000-0000-0000-0000000000f1' where id = 'bbbbbbbb-0000-0000-0000-0000000000c1';
    raise exception 'FALLA: B le puso a su nodo el tipo privado de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    insert into conexiones (origen_id, relacion, destino_id) values ('bbbbbbbb-0000-0000-0000-0000000000c1', 'trata_sobre', 'aaaaaaaa-0000-0000-0000-0000000000c1');
    raise exception 'FALLA: B conectó su nodo con uno de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    update nodos set padre_id = 'aaaaaaaa-0000-0000-0000-0000000000c1' where id = 'bbbbbbbb-0000-0000-0000-0000000000c1';
    raise exception 'FALLA: B metió su nodo en una carpeta de A';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
  -- Ni regalarle algo suyo a A: el dueño de un nodo no se cambia (paso 156; antes lo frenaba la seguridad por fila).
  begin
    update nodos set owner_id = 'aaaaaaaa-0000-0000-0000-00000000000a' where id = 'bbbbbbbb-0000-0000-0000-0000000000c1';
    raise exception 'FALLA: B le pasó su nodo a A';
  exception when insufficient_privilege or raise_exception then if sqlerrm like 'FALLA%' then raise; end if;
  end;
end $$;

-- A puede borrar su tipo privado (B no lo dejó «tomado»).
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-00000000000a';
delete from nodos where id = 'aaaaaaaa-0000-0000-0000-0000000000c3';
delete from tipos where id = 'aaaaaaaa-0000-0000-0000-0000000000f1';

-- Borrar la cuenta de A se lleva todo lo suyo y nada de B.
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-00000000000a';
do $$ declare n int; begin
  select count(*) into n from nodos      where owner_id = 'aaaaaaaa-0000-0000-0000-00000000000a'; assert n = 0, 'quedaron ' || n || ' nodos de A';
  select count(*) into n from registros  where owner_id = 'aaaaaaaa-0000-0000-0000-00000000000a'; assert n = 0, 'quedaron registros de A';
  select count(*) into n from conexiones where owner_id = 'aaaaaaaa-0000-0000-0000-00000000000a'; assert n = 0, 'quedaron conexiones de A';
  select count(*) into n from tipos      where owner_id = 'aaaaaaaa-0000-0000-0000-00000000000a'; assert n = 0, 'quedaron tipos de A';
  select count(*) into n from nodos      where owner_id = 'bbbbbbbb-0000-0000-0000-00000000000b'; assert n = 1, 'B perdió su nodo';
end $$;
delete from auth.users where id = 'bbbbbbbb-0000-0000-0000-00000000000b';

select 'PRUEBAS DE AISLAMIENTO ENTRE CUENTAS PASARON' as resultado;
