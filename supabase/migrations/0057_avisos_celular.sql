-- Paso 7 del gestor de planes: avisar al celular cuando una sesión de Claude Code pregunta, termina o falla (Web Push).
--   avisos_suscripciones  un aparato donde tocaste «Activar avisos». La lee el servidor (estado-servidor/avisos.mjs).
-- Como en el 0054: solo el dueño del servidor y solo desde la web. Una IA conectada no puede: suscribir un aparato es
-- recibir los títulos y preguntas de tus sesiones. (Se puede pegar dos veces sin error.)

create table if not exists public.avisos_suscripciones (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destino  text not null check (length(destino) <= 1000 and destino like 'https://%'),
  p256dh   text not null check (length(p256dh) <= 100),
  auth     text not null check (length(auth) <= 40),
  creado   timestamptz not null default now(),
  primary key (owner_id, destino)
);

alter table public.avisos_suscripciones enable row level security;
drop policy if exists avisos_suscripciones_dueno on public.avisos_suscripciones;
create policy avisos_suscripciones_dueno on public.avisos_suscripciones for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');
drop policy if exists avisos_suscripciones_solo_web on public.avisos_suscripciones;
create policy avisos_suscripciones_solo_web on public.avisos_suscripciones as restrictive for insert to authenticated
  with check ((select public.entro_por_la_web()));
drop policy if exists avisos_suscripciones_no_cambia on public.avisos_suscripciones;
create policy avisos_suscripciones_no_cambia on public.avisos_suscripciones as restrictive for update to authenticated
  using ((select public.entro_por_la_web())) with check ((select public.entro_por_la_web()));

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.avisos_suscripciones from anon; end if;
end $$;
revoke all on public.avisos_suscripciones from public;
grant select, insert, update, delete on public.avisos_suscripciones to authenticated;

notify pgrst, 'reload schema';
