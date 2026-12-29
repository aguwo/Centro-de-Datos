-- Paso 4 del gestor cómodo (SQL 0059): los avisos son cortos, salen solo cuando algo cambia y solo los escucha el dueño
-- del servidor (no una IA conectada). Se corre con tests/probar_bd.sh. Primero arma un Realtime de mentira.
create schema if not exists realtime;
create table realtime.messages (id bigint generated always as identity primary key, topic text, extension text not null default 'broadcast', payload jsonb);
alter table realtime.messages enable row level security;
create or replace function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$
  insert into realtime.messages (topic, payload) values ($3, $1) $$;
grant usage on schema realtime to authenticated;
grant select, insert on realtime.messages to authenticated;
\i supabase/migrations/0059_avisos_del_gestor.sql

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}'; -- el servidor
insert into conversaciones (id, sesion) values ('99999999-0000-0000-0000-000000000001', 'web.prueba');
update conversaciones set titulo = 'sin aviso' where id = '99999999-0000-0000-0000-000000000001';
update conversaciones set leido = 0 where id = '99999999-0000-0000-0000-000000000001'; -- aunque no cambie de número
insert into conversacion_sesiones (sesion) values ('web.prueba');
update conversacion_sesiones set visto = now() + interval '30 seconds', trabajando = false where sesion = 'web.prueba'; -- la señal periódica
update conversacion_sesiones set trabajando = true where sesion = 'web.prueba';
insert into servidor_pedidos (tipo) values ('raices');
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}'; -- la web
insert into conversacion_ordenes (sesion, tipo, texto) values ('web.prueba', 'mensaje', 'un texto privado');
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
update conversacion_ordenes set estado = 'entregada' where sesion = 'web.prueba';
update conversacion_ordenes set estado = 'entregada' where sesion = 'web.prueba';
reset role;
do $$ declare van text; begin
  select string_agg(split_part(topic, ':', 1) || ' ' || (payload->>'t') || ' ' || coalesce(payload->>'clave', '-'), ', ' order by id) into van from realtime.messages;
  assert van = 'web mensajes web.prueba, web sesion web.prueba, web sesion web.prueba, servidor pedido -, servidor orden -, web orden web.prueba', van;
  assert (select count(*) from realtime.messages where topic not like '%:11111111-1111-1111-1111-111111111111') = 0;
  assert (select count(*) from realtime.messages where payload::text like '%privado%') = 0, 'un aviso no lleva textos';
end $$;

-- Quién escucha.
set role authenticated;
set realtime.topic = 'web:11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from realtime.messages) > 0, 'el dueño escucha';
  begin insert into realtime.messages (topic) values ('web:x'); raise exception 'se pudo mandar un aviso desde fuera';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin assert (select count(*) from realtime.messages) = 0, 'una IA conectada no escucha'; end $$;
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin assert (select count(*) from realtime.messages) = 0, 'otra cuenta no escucha'; end $$;
reset role;
reset realtime.topic;
reset request.jwt.claims;

-- Un aviso que falla no frena lo que se guarda.
create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$
  begin raise exception 'sin Realtime'; end $$;
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
update conversaciones set leido = 5 where id = '99999999-0000-0000-0000-000000000001';
do $$ begin assert (select leido from conversaciones where id = '99999999-0000-0000-0000-000000000001') = 5; end $$;
delete from conversacion_ordenes where sesion = 'web.prueba';
delete from conversacion_sesiones where sesion = 'web.prueba';
delete from conversaciones where id = '99999999-0000-0000-0000-000000000001';
delete from servidor_pedidos;
reset role;
reset request.jwt.claims;
drop schema realtime cascade;
