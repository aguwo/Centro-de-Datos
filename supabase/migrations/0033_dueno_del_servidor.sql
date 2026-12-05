-- Paso 143: el servidor y Martita son solo del dueño del servidor (Agustín). Decisión 2026-12-05: varios usuarios.
-- Con varias cuentas, cada una conecta su propia IA por MCP a SU centro de datos, pero ni ella ni su web manejan
-- el servidor: ni panel, ni archivos, ni Martita, ni su voz. Ya era así en la práctica (el servidor y Martita usan la
-- sesión de Agustín y la seguridad por fila no les muestra lo ajeno), pero otra cuenta igual podía llenar estas
-- tablas con filas suyas. Desde aquí la base lo exige: además de ser el dueño de la fila, hay que ser dueño del servidor.
--
--   servidor_duenos   quién es dueño del servidor. Nadie la ve ni la cambia desde la web o un conector
--                     (sin políticas): se edita solo en el editor SQL de Supabase.
--   es_dueno_del_servidor()  dice si QUIEN PREGUNTA es dueño (sí o no, nada más). La web la usa para saber si
--                     mostrar el servidor y Martita. Corre con permisos propios solo para poder leer esa tabla.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.servidor_duenos (
  usuario uuid primary key references auth.users (id) on delete cascade,
  desde   timestamptz not null default now()
);
alter table public.servidor_duenos enable row level security; -- y sin políticas: nadie la lee por la API
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.servidor_duenos from anon; end if;
  revoke all on public.servidor_duenos from authenticated;
end $$;

create or replace function public.es_dueno_del_servidor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.servidor_duenos where usuario = (select auth.uid()));
$$;
revoke all on function public.es_dueno_del_servidor() from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on function public.es_dueno_del_servidor() from anon; end if;
end $$;
grant execute on function public.es_dueno_del_servidor() to authenticated;

-- El primer dueño: la primera cuenta que se creó (la de Agustín: la web fue de una sola persona hasta el 5-dic).
-- Solo si la tabla está vacía. Revisa el correo que sale al final; si no es el tuyo, corrígelo a mano.
insert into public.servidor_duenos (usuario)
select id from auth.users where not exists (select 1 from public.servidor_duenos) order by created_at limit 1;

-- Las tablas del servidor (pasos 137 y 137b) y de Martita (139 y 141): lo tuyo, y solo si eres dueño del servidor.
do $$
declare t text;
begin
  foreach t in array array['servidor_estado', 'servidor_muestras', 'servidor_pedidos', 'martita_mensajes', 'martita_voz'] loop
    if to_regclass('public.' || t) is null then raise notice 'Falta la tabla % (se salta; pega su SQL y vuelve a pegar este)', t; continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_dueno', t);
    execute format('create policy %I on public.%I for all to authenticated
      using (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()))
      with check (owner_id = (select auth.uid()) and (select public.es_dueno_del_servidor()))', t || '_dueno', t);
  end loop;
end $$;

-- Los audios de Martita en Storage (paso 141): igual.
drop policy if exists martita_voz_archivos on storage.objects;
create policy martita_voz_archivos on storage.objects for all to authenticated
  using (bucket_id = 'martita-voz' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_dueno_del_servidor()))
  with check (bucket_id = 'martita-voz' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_dueno_del_servidor()));

-- Quién quedó como dueño del servidor (debería salir solo tu correo).
select u.email as dueno_del_servidor, d.desde from public.servidor_duenos d join auth.users u on u.id = d.usuario;
