-- Paso 4 del gestor cómodo: los cambios de las sesiones casi al instante. La base avisa por Realtime (Broadcast privado)
-- que algo cambió; el aviso es corto (qué y de qué sesión, nunca textos) y cada uno lee después lo suyo, como siempre.
-- Dos temas por dueño, para que nadie despierte con sus propios avisos:
--   web:<dueño>       para el gestor abierto: mensajes nuevos, cómo va una orden, si una sesión trabaja o pregunta.
--   servidor:<dueño>  para estado-servidor: lo que escribes y los archivos que pides.
-- La señal periódica de cada sesión (visto) no avisa. Solo el dueño del servidor y sin IA conectadas puede escuchar, y
-- nadie puede mandar avisos desde fuera. Sin este SQL todo sigue como antes, preguntando. (Se puede pegar dos veces.)

-- Un aviso que no sale nunca frena lo que se estaba guardando. security definer: quien guarda no puede escribir en realtime.
create or replace function public.avisar_cambio() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  tema text;
  dato jsonb;
begin
  if tg_table_name = 'conversaciones' then
    tema := 'web:'; dato := jsonb_build_object('t', 'mensajes', 'clave', coalesce(new.sesion, new.id::text), 'id', new.id);
  elsif tg_table_name = 'conversacion_sesiones' then
    tema := 'web:'; dato := jsonb_build_object('t', 'sesion', 'clave', new.sesion);
  elsif tg_table_name = 'conversacion_ordenes' and tg_op = 'INSERT' then
    tema := 'servidor:'; dato := jsonb_build_object('t', 'orden');
  elsif tg_table_name = 'conversacion_ordenes' then
    tema := 'web:'; dato := jsonb_build_object('t', 'orden', 'clave', new.sesion);
  else
    tema := 'servidor:'; dato := jsonb_build_object('t', 'pedido');
  end if;
  begin
    perform realtime.send(dato, 'cambio', tema || new.owner_id::text, true);
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function public.avisar_cambio() from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on function public.avisar_cambio() from anon; end if;
  if exists (select from pg_roles where rolname = 'authenticated') then revoke all on function public.avisar_cambio() from authenticated; end if;
end $$;

-- «leido» se guarda al final, cuando ya entraron los mensajes: ese es el momento de avisar (aunque no cambie de número,
-- porque un mensaje a medias se reescribe en el mismo lugar).
drop trigger if exists avisar_mensajes on public.conversaciones;
create trigger avisar_mensajes after update of leido on public.conversaciones
  for each row execute function public.avisar_cambio();

drop trigger if exists avisar_sesion_nueva on public.conversacion_sesiones;
create trigger avisar_sesion_nueva after insert on public.conversacion_sesiones
  for each row execute function public.avisar_cambio();
drop trigger if exists avisar_sesion_cambia on public.conversacion_sesiones;
create trigger avisar_sesion_cambia after update on public.conversacion_sesiones
  for each row when (old.trabajando is distinct from new.trabajando or old.pregunta is distinct from new.pregunta)
  execute function public.avisar_cambio();

drop trigger if exists avisar_orden_nueva on public.conversacion_ordenes;
create trigger avisar_orden_nueva after insert on public.conversacion_ordenes
  for each row execute function public.avisar_cambio();
drop trigger if exists avisar_orden_cambia on public.conversacion_ordenes;
create trigger avisar_orden_cambia after update of estado on public.conversacion_ordenes
  for each row when (old.estado is distinct from new.estado) execute function public.avisar_cambio();

drop trigger if exists avisar_pedido on public.servidor_pedidos;
create trigger avisar_pedido after insert on public.servidor_pedidos
  for each row execute function public.avisar_cambio();

-- Quién puede escuchar. Sin política de insert: desde la API no se puede mandar un aviso. (El servidor entra con enlace de
-- correo, no por la web: por eso no se pide entro_por_la_web().)
do $$ begin
  if to_regclass('realtime.messages') is null then return; end if; -- la base de prueba no tiene Realtime
  execute 'drop policy if exists avisos_del_gestor_leer on realtime.messages';
  execute $p$
    create policy avisos_del_gestor_leer on realtime.messages for select to authenticated using (
      realtime.messages.extension = 'broadcast'
      and (select realtime.topic()) in ('web:' || (select auth.uid())::text, 'servidor:' || (select auth.uid())::text)
      and (select public.es_dueno_del_servidor())
      and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  $p$;
end $$;
