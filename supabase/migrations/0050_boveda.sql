-- Paso 285 (C3b): la bóveda cifrada de claves. Decisión 2026-12-21.
--
--   boveda         una fila por cuenta: la «clave de la bóveda» (una clave AES-GCM al azar) guardada CIFRADA dos veces,
--                  una con la contraseña maestra y otra con el código de recuperación. Todo se cifra en el navegador
--                  (WebCrypto): la contraseña, el código y la clave de la bóveda nunca llegan a la base. Sin verificador
--                  aparte: una contraseña mala falla sola al abrir la clave (AES-GCM la rechaza).
--   boveda_claves  cada clave de la persona: nombre, para qué sirve y cuándo vence en claro (para los avisos); el valor
--                  va cifrado (valor + iv, en base64).
--   NO son nodos: no entran al historial (SQL 0049), al grafo, a la búsqueda ni al MCP (el agente no tiene ninguna
--   herramienta sobre estas tablas). Los respaldos solo traen texto cifrado.
--   Seguridad por fila: cada cuenta ve y cambia SOLO lo suyo. Ni siquiera la cuenta dueña del servidor ve las de otra.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.boveda (
  owner_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  creada       timestamptz not null default now(),
  actualizada  timestamptz not null default now(),
  -- Contraseña maestra: sal propia, vueltas de PBKDF2-SHA256 (se guardan para poder subirlas después) y la clave de la bóveda cifrada.
  sal          text not null check (sal ~ '^[A-Za-z0-9+/]+={0,2}$' and length(sal) between 16 and 64),
  vueltas      integer not null check (vueltas between 600000 and 10000000),
  iv           text not null check (iv ~ '^[A-Za-z0-9+/]+={0,2}$' and length(iv) between 16 and 24),
  llave        text not null check (llave ~ '^[A-Za-z0-9+/]+={0,2}$' and length(llave) between 40 and 200),
  -- Código de recuperación: lo mismo, con su propia sal, vueltas e IV.
  rec_sal      text not null check (rec_sal ~ '^[A-Za-z0-9+/]+={0,2}$' and length(rec_sal) between 16 and 64),
  rec_vueltas  integer not null check (rec_vueltas between 600000 and 10000000),
  rec_iv       text not null check (rec_iv ~ '^[A-Za-z0-9+/]+={0,2}$' and length(rec_iv) between 16 and 24),
  rec_llave    text not null check (rec_llave ~ '^[A-Za-z0-9+/]+={0,2}$' and length(rec_llave) between 40 and 200)
);
alter table public.boveda enable row level security;

create table if not exists public.boveda_claves (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creada     timestamptz not null default now(),
  actualizada timestamptz not null default now(),
  nombre     text not null check (length(btrim(nombre)) between 1 and 120),
  para_que   text not null default '' check (length(para_que) <= 500),
  vence      date,
  iv         text not null check (iv ~ '^[A-Za-z0-9+/]+={0,2}$' and length(iv) between 16 and 24),
  valor      text not null check (valor ~ '^[A-Za-z0-9+/]+={0,2}$' and length(valor) between 24 and 16000)
);
create index if not exists boveda_claves_owner on public.boveda_claves (owner_id, nombre);
alter table public.boveda_claves enable row level security;

do $$ declare t text; begin
  foreach t in array array['boveda', 'boveda_claves'] loop
    execute format('drop policy if exists %I on public.%I', t || '_leer', t);
    execute format('create policy %I on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t || '_leer', t);
    execute format('drop policy if exists %I on public.%I', t || '_crear', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t || '_crear', t);
    execute format('drop policy if exists %I on public.%I', t || '_cambiar', t);
    execute format('create policy %I on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_cambiar', t);
    execute format('drop policy if exists %I on public.%I', t || '_borrar', t);
    execute format('create policy %I on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t || '_borrar', t);
    if exists (select from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    execute format('revoke all on public.%I from public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- «actualizada» se pone sola al cambiar.
create or replace function public.boveda_tocar() returns trigger language plpgsql set search_path = '' as $$
begin new.actualizada := now(); return new; end $$;
drop trigger if exists boveda_tocar on public.boveda;
create trigger boveda_tocar before update on public.boveda for each row execute function public.boveda_tocar();
drop trigger if exists boveda_claves_tocar on public.boveda_claves;
create trigger boveda_claves_tocar before update on public.boveda_claves for each row execute function public.boveda_tocar();

notify pgrst, 'reload schema';
