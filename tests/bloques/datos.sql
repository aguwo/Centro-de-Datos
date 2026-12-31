-- Las cuentas inventadas de tests/bloques/web.mjs, y lo que Supabase trae y el Postgres de prueba no.
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', current_setting('request.jwt.claim.sub', true))::uuid $$;
create role entrada login noinherit; grant anon, authenticated to entrada;
grant usage on schema public to anon;
grant select, insert, update, delete on nodos, conexiones, registros, tipos, disposiciones, perfiles, martita_mensajes, preferencias to authenticated;
grant select on arbol, registros_legibles, miembros to authenticated;
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'ana@example.com'), ('22222222-2222-2222-2222-222222222222', 'beto@example.com');
insert into servidor_duenos (usuario) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
insert into perfiles (id, usuario, nombre) values ('11111111-1111-1111-1111-111111111111', 'ana', 'Ana'), ('22222222-2222-2222-2222-222222222222', 'beto', 'Beto');
create temp table t (id uuid, quien int, tipo text, titulo text, padre uuid);
insert into t values
 ('a0000000-0000-0000-0000-000000000001', 1, 'area', 'Casa', null), ('a0000000-0000-0000-0000-000000000002', 1, 'tarea', 'Regar las plantas', 'a0000000-0000-0000-0000-000000000001'),
 ('a0000000-0000-0000-0000-000000000003', 1, 'tarea', 'Comprar pan', 'a0000000-0000-0000-0000-000000000001'), ('a0000000-0000-0000-0000-000000000004', 1, 'proyecto', 'Viaje', 'a0000000-0000-0000-0000-000000000001'),
 ('b0000000-0000-0000-0000-000000000001', 2, 'area', 'Pieza', null), ('b0000000-0000-0000-0000-000000000002', 2, 'tarea', 'Secreto de Beto', 'b0000000-0000-0000-0000-000000000001');
insert into nodos (id, owner_id, tipo_id, titulo, padre_id, estado)
  select t.id, case quien when 1 then '11111111-1111-1111-1111-111111111111' else '22222222-2222-2222-2222-222222222222' end::uuid, p.id, t.titulo, t.padre, case when t.tipo = 'tarea' then 'Por hacer' end
  from t join tipos p on p.clave = t.tipo and p.owner_id is null order by t.padre nulls first, t.id;
insert into miembros (proyecto_id, usuario_id, rol, aceptado) values ('a0000000-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'lector', true);
insert into disposiciones (owner_id, apartado, columnas) values ('11111111-1111-1111-1111-111111111111', 'pagina:a0000000-0000-0000-0000-000000000001', '[]'), ('22222222-2222-2222-2222-222222222222', 'pagina:b0000000-0000-0000-0000-000000000001', '[]');
