-- Paso 363 (paso 1 del plan «gestor cómodo, rápido y completo»): las mediciones de la web.
--   mediciones  un número resumido por día, versión, aparato, navegador y medida. Nunca textos, títulos ni notas:
--               la base rechaza cualquier medida que no esté en la lista y cualquier versión que no sea un número.
-- La escribe solo el dueño del servidor desde la web; una IA conectada no la ve. (Se puede pegar dos veces sin error.)

create table if not exists public.mediciones (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia      date not null,
  version  text not null check (version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$'),
  aparato  text not null check (aparato in ('pc', 'celular')),
  equipo   uuid not null,
  metrica  text not null check (metrica in (
    'clic', 'clic_web', 'teclado', 'congelon', 'abrir', 'abrir_gestor', 'mensaje', 'toques', 'pantallas', 'boton', 'error',
    'uso', 'reposo', 'escondida', 'consulta_uso', 'consulta_reposo', 'consulta_escondida', 'propio', 'redibujo', 'redibujo_gestor', 'lectura',
    'rec_inicio', 'rec_real', 'rec_vuelta', 'rec_escritura', 'rec_otra', 'vidrio_con', 'vidrio_sin')),
  n        integer not null check (n >= 0),
  suma     double precision not null check (suma >= 0 and suma < 1e15),
  tramos   integer[] check (array_length(tramos, 1) <= 12),
  primary key (owner_id, dia, version, aparato, equipo, metrica)
);

alter table public.mediciones enable row level security;
drop policy if exists mediciones_dueno on public.mediciones;
create policy mediciones_dueno on public.mediciones for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '')
  with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()) and coalesce((select public.historial_claims()) ->> 'client_id', '') = '');
drop policy if exists mediciones_solo_web on public.mediciones;
create policy mediciones_solo_web on public.mediciones as restrictive for insert to authenticated
  with check ((select public.entro_por_la_web()));
drop policy if exists mediciones_no_cambia on public.mediciones;
create policy mediciones_no_cambia on public.mediciones as restrictive for update to authenticated
  using ((select public.entro_por_la_web())) with check ((select public.entro_por_la_web()));
drop policy if exists mediciones_no_borra on public.mediciones;
create policy mediciones_no_borra on public.mediciones as restrictive for delete to authenticated
  using ((select public.entro_por_la_web()));

do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.mediciones from anon; end if;
end $$;
revoke all on public.mediciones from public;
grant select, insert, update, delete on public.mediciones to authenticated;

notify pgrst, 'reload schema';
