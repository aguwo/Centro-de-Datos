-- Paso 137: el panel del servidor. El servidor de la casa (Ubuntu, solo por Tailscale) no se abre a internet:
-- en vez de que la web le pregunte, él cuenta cómo está. Un programa chico (estado-servidor/) lee sus números cada
-- 5 segundos y los deja aquí con tu sesión; la web los recibe al instante por tiempo real (paso 25).
--
--   servidor_estado    UNA fila por equipo: cómo está ahora (CPU, memoria, disco, temperatura, servicios...).
--                      Se reemplaza cada vez. Si su «fecha» se queda vieja, el servidor no está respondiendo.
--   servidor_muestras  una fila por minuto con lo justo para los gráficos (CPU, memoria, temperatura y red).
--                      El mismo programa borra lo de hace más de 2 días, así la tabla no crece.
-- (Se puede pegar dos veces sin error: lo que ya existe se salta.)

create table if not exists public.servidor_estado (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  equipo   text not null default 'servidor',               -- por si algún día hay más de uno (el PC, una Raspberry...)
  fecha    timestamptz not null default now(),             -- cuándo lo midió
  datos    jsonb not null,                                 -- lo medido (ver estado-servidor/medir.mjs)
  primary key (owner_id, equipo)
);

create table if not exists public.servidor_muestras (
  id       bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  equipo   text not null default 'servidor',
  fecha    timestamptz not null default now(),
  cpu      real,   -- % de uso
  ram      real,   -- % de uso
  temp     real,   -- °C
  baja     real,   -- bytes por segundo que entran
  sube     real    -- bytes por segundo que salen
);
create index if not exists servidor_muestras_fecha on public.servidor_muestras (owner_id, equipo, fecha);

-- Solo ves y escribes lo tuyo (como todo lo demás).
alter table public.servidor_estado enable row level security;
alter table public.servidor_muestras enable row level security;
drop policy if exists servidor_estado_dueno on public.servidor_estado;
create policy servidor_estado_dueno on public.servidor_estado for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists servidor_muestras_dueno on public.servidor_muestras;
create policy servidor_muestras_dueno on public.servidor_muestras for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Tiempo real: la web se entera de cada medición sin preguntar.
do $$
declare tabla text;
begin
  foreach tabla in array array['servidor_estado', 'servidor_muestras'] loop
    if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tabla) then
      execute format('alter publication supabase_realtime add table public.%I', tabla);
    end if;
  end loop;
end $$;
