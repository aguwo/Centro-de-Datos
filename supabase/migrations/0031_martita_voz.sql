-- Paso 141: la voz de Martita en el chat web. Cada mensaje de Martita trae un botón «Escuchar».
-- El servidor no se abre a internet, así que la web no le pide el audio directo: deja aquí un pedido
-- (qué mensaje quiere oír); Martita (martita.service) lo recibe por tiempo real, genera el audio con su voz
-- (martita-voz.service, Piper, local) y lo sube a Storage, al cajón privado «martita-voz», en tu carpeta
-- (<tu id>/<id del mensaje>.mp3). Luego marca el pedido «listo» y la web lo descarga y lo toca.
-- Un mensaje se convierte en audio una sola vez: la segunda vez la web lo descarga directo.
-- Martita borra los audios (y sus pedidos) de más de 7 días.
-- (Se puede pegar dos veces sin error.)

create table if not exists public.martita_voz (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mensaje_id uuid not null references public.martita_mensajes (id) on delete cascade,
  estado     text not null default 'pendiente' check (estado in ('pendiente', 'listo', 'error')),
  ruta       text check (char_length(ruta) <= 300),   -- dónde quedó el audio en el cajón martita-voz
  segundos   real,                                     -- cuánto dura
  error      text check (char_length(error) <= 500),
  creado     timestamptz not null default now(),
  respondido timestamptz,
  unique (owner_id, mensaje_id)                        -- un audio por mensaje: pedirlo dos veces no lo repite
);
create index if not exists martita_voz_pendientes on public.martita_voz (owner_id, creado) where estado = 'pendiente';
create index if not exists martita_voz_mensaje on public.martita_voz (mensaje_id);

alter table public.martita_voz enable row level security;
drop policy if exists martita_voz_dueno on public.martita_voz;
create policy martita_voz_dueno on public.martita_voz for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

do $$ begin
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'martita_voz') then
    alter publication supabase_realtime add table public.martita_voz;
  end if;
end $$;

-- El cajón de Storage: privado (sin enlace público), solo audio y de hasta 10 MB por archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('martita-voz', 'martita-voz', false, 10485760, array['audio/mpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Cada uno ve, sube y borra solo lo de su carpeta (la primera parte de la ruta es su id).
drop policy if exists martita_voz_archivos on storage.objects;
create policy martita_voz_archivos on storage.objects for all to authenticated
  using (bucket_id = 'martita-voz' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'martita-voz' and (storage.foldername(name))[1] = (select auth.uid())::text);
