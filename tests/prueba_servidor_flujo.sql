-- Paso 220: el flujo de trabajo (servidor_flujo) es solo de la cuenta dueña del servidor. Se corre con
-- tests/probar_bd.sh después de prueba_dueno_servidor.sql (el usuario 1 es dueño; el 2, otra cuenta cualquiera).
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  -- Una fila por día: la segunda medición del mismo día la reemplaza (como el upsert del servidor).
  insert into servidor_flujo (dia, datos) values ('2026-12-05', '{"sesiones": 40}');
  insert into servidor_flujo (dia, datos) values ('2026-12-06', '{"sesiones": 50}');
  insert into servidor_flujo (dia, datos) values ('2026-12-06', '{"sesiones": 52}')
    on conflict (owner_id, dia) do update set datos = excluded.datos, fecha = excluded.fecha;
  select count(*) into n from servidor_flujo; assert n = 2, 'el dueño debería tener una fila por día';
  assert (select datos->>'sesiones' from servidor_flujo where dia = '2026-12-06') = '52', 'la medición nueva del día reemplaza a la vieja';
  -- Solo objetos JSON.
  begin insert into servidor_flujo (dia, datos) values ('2026-12-01', '[1, 2]'); raise exception 'aceptó datos que no son un objeto';
  exception when check_violation then null; end;
  -- El dueño borra lo viejo (la limpieza de 120 días).
  delete from servidor_flujo where dia < '2026-12-06';
  get diagnostics n = row_count; assert n = 1, 'el dueño debería poder borrar lo viejo';
end $$;

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  select count(*) into n from servidor_flujo; assert n = 0, 'otra cuenta no debería ver el flujo del dueño';
  begin insert into servidor_flujo (datos) values ('{}'); raise exception 'otra cuenta escribió en servidor_flujo';
  exception when insufficient_privilege then null; end;
  begin insert into servidor_flujo (owner_id, datos) values ('11111111-1111-1111-1111-111111111111', '{}');
    raise exception 'otra cuenta escribió a nombre del dueño';
  exception when insufficient_privilege then null; end;
  update servidor_flujo set datos = '{}';
  get diagnostics n = row_count; assert n = 0, 'otra cuenta cambió el flujo del dueño';
  delete from servidor_flujo;
  get diagnostics n = row_count; assert n = 0, 'otra cuenta borró el flujo del dueño';
end $$;

-- Sin sesión (anon): ni siquiera puede leer la tabla. Como en Supabase, anon recibe permisos sobre las tablas nuevas
-- de public; el SQL 0046 (pegado otra vez aquí) se los quita.
reset role;
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end $$;
grant usage on schema public to anon;
grant all on public.servidor_flujo to anon;
\ir ../supabase/migrations/0046_servidor_flujo.sql
set role anon;
do $$ begin
  begin perform 1 from public.servidor_flujo; raise exception 'anon leyó servidor_flujo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from servidor_flujo) = 1, 'al dueño no le debería faltar nada';
end $$;
reset role;
\echo 'PRUEBAS DEL FLUJO DE TRABAJO PASARON'
