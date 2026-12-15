-- Paso 279 (Fase 1 · C2): el historial de cambios del Centro.
--
-- Cada vez que algo cambia en nodos, conexiones, registros o páginas (disposiciones), la base anota sola en
-- `historial` qué cambió, el antes y el después (solo los campos que cambiaron; al crear o borrar, la fila entera),
-- cuándo, quién, por dónde y en qué conversación. Lo anota la base y no la web o el MCP: así no se escapa nada,
-- venga de donde venga. Sirve para ver la línea de tiempo, para deshacer (uno, o en grupo) y para el «qué cambió
-- ayer». El deshacer de las páginas (D5) usa este mismo historial.
--
-- Decisiones (ver «Decisión 2026-12-15: cómo funciona el historial de cambios (C2)» en el centro de datos):
--  - Quién: sin cambiar cómo entran las IA. Cada sesión de Supabase trae su número (session_id) y cada cliente
--    OAuth su client_id; en la web se les pone nombre una vez (`historial_nombres`).
--  - Lo de más de 6 meses se ARCHIVA (queda, marcado), no se borra. Solo «olvidar» borra de verdad.
--  - Si alguien con quien compartes un proyecto cambia algo tuyo, sale en TU historial con su nombre (autor_id).
--  - «Última vez que se abrió» (abierto_en) es una propiedad del nodo, pero abrir no es un cambio: no se anota.
--
-- Se puede pegar dos veces sin error.

-- 1. La tabla ---------------------------------------------------------------------------------------------------

create table if not exists public.historial (
  id           bigint generated always as identity primary key,       -- el orden en que pasaron las cosas
  owner_id     uuid not null references auth.users (id) on delete cascade,  -- dueño de LO QUE cambió (él lo ve)
  autor_id     uuid references auth.users (id) on delete set null,     -- quién lo cambió (otra cuenta si es compartido)
  quien        text not null,        -- 'sesion:<session_id>', 'cliente:<client_id>' o 'sistema' (nombre en historial_nombres)
  canal        text not null,        -- 'web', 'mcp', 'martita'… (lo manda quien escribe) o 'sistema'
  conversacion text,                 -- la conversación o vuelta en que se hizo, si quien escribe la manda
  tanda        bigint not null,      -- la transacción: todo lo de una misma acción (y sus cascadas) comparte tanda
  cuando       timestamptz not null default now(),
  tabla        text not null check (tabla in ('nodos', 'conexiones', 'registros', 'disposiciones')),
  fila         text not null,        -- id de la fila (en disposiciones, el apartado)
  nodo_id      uuid,                 -- el nodo al que toca (sin FK: el historial de un nodo borrado sigue)
  otro_id      uuid,                 -- el otro nodo (destino de una conexión, «otro» de un registro)
  titulo       text,                 -- el título del nodo en ese momento, para mostrarlo aunque se borre
  accion       text not null,        -- crear, editar, archivar, desarchivar, borrar, conectar, desconectar
  antes        jsonb,                -- null al crear
  despues      jsonb,                -- null al borrar
  tapados      text[] not null default '{}',    -- campos del ANTES donde se taparon claves: deshacer no puede devolver ese valor
                                                -- (las del después se ven como «[clave quitada]» y no estorban para deshacer)
  deshace      bigint,               -- si este cambio deshizo otro, cuál
  archivado    boolean not null default false   -- más de 6 meses: queda, pero no sale si no se pide
);

create index if not exists historial_owner_cuando_idx on public.historial (owner_id, cuando desc);
create index if not exists historial_nodo_idx         on public.historial (owner_id, nodo_id, id desc);
create index if not exists historial_otro_idx         on public.historial (owner_id, otro_id) where otro_id is not null;
create index if not exists historial_fila_idx         on public.historial (tabla, fila, id);
create index if not exists historial_conversacion_idx on public.historial (owner_id, conversacion) where conversacion is not null;
create index if not exists historial_tanda_idx        on public.historial (owner_id, tanda);

-- Solo el dueño lo lee. Nadie lo escribe directo: lo llenan los triggers (security definer).
alter table public.historial enable row level security;
drop policy if exists historial_leer on public.historial;
create policy historial_leer on public.historial for select to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.historial from anon, authenticated;
grant select on public.historial to authenticated;

-- El nombre de cada sesión o cliente («sesion:abc…» → «Martita»). Lo pone la persona en la web.
create table if not exists public.historial_nombres (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quien    text not null,
  nombre   text not null check (char_length(nombre) between 1 and 60),
  primary key (owner_id, quien)
);
alter table public.historial_nombres enable row level security;
drop policy if exists historial_nombres_dueno on public.historial_nombres;
create policy historial_nombres_dueno on public.historial_nombres for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.historial_nombres from anon, authenticated;
grant select, insert, update, delete on public.historial_nombres to authenticated;

-- 2. Propiedades propias de cada nodo ------------------------------------------------------------------------------
-- creado_en, actualizado_en y creado_por (0039) ya existían. Lo de antes de este paso queda vacío («antes del historial»).

alter table public.nodos add column if not exists creado_quien  text;
alter table public.nodos add column if not exists creado_canal  text;
alter table public.nodos add column if not exists editado_por   uuid references auth.users (id) on delete set null;
alter table public.nodos add column if not exists editado_quien text;
alter table public.nodos add column if not exists ediciones     integer not null default 0;
alter table public.nodos add column if not exists archivado_en  timestamptz;
alter table public.nodos add column if not exists abierto_en    timestamptz;

-- 3. Quién, por dónde y en qué conversación ----------------------------------------------------------------------
-- Supabase (PostgREST) deja el token en request.jwt.claims y los encabezados en request.headers.
-- El canal y la conversación los manda quien escribe (x-centro-canal, x-centro-conversacion): son una etiqueta,
-- no una prueba de identidad. Lo que identifica es la sesión o el cliente del token.

create or replace function public.historial_claims() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;

create or replace function public.historial_encabezado(nombre text) returns text
language sql stable set search_path = '' as $$
  select left(nullif(btrim(coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb) ->> nombre), ''), 200)
$$;

create or replace function public.historial_quien() returns text
language sql stable set search_path = '' as $$
  select coalesce('cliente:' || nullif(c ->> 'client_id', ''),
                  'sesion:'  || nullif(c ->> 'session_id', ''),
                  case when c ->> 'sub' is not null then 'cuenta' else 'sistema' end)
  from (select public.historial_claims() as c) x
$$;

create or replace function public.historial_canal() returns text
language sql stable set search_path = '' as $$
  select coalesce(left(lower(public.historial_encabezado('x-centro-canal')), 20),
                  case when public.historial_claims() ->> 'client_id' is not null then 'mcp'
                       when public.historial_claims() ->> 'sub' is not null then 'sin canal'
                       else 'sistema' end)
$$;

-- 4. Tapar claves --------------------------------------------------------------------------------------------------
-- Antes de guardar el antes y el después, todo lo que parezca clave, token o contraseña queda «[clave quitada]».
-- Solo se tapan textos con forma de clave conocida o con etiqueta («clave: …», «token=…»); un hash de git o un
-- id no se tapan, para no esconder lo que sí sirve.

create or replace function public.tapar_texto(t text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if t is null then return null; end if;
  -- Llaves privadas enteras.
  t := regexp_replace(t, '-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----', '[clave quitada]', 'g');
  -- Formas conocidas: Anthropic/OpenAI (sk-), GitHub, Slack, AWS, Google, JWT (eyJ…).
  t := regexp_replace(t, '\msk-[A-Za-z0-9_-]{16,}', '[clave quitada]', 'g');
  t := regexp_replace(t, '\m(sk|rk|pk)_(live|test)_[A-Za-z0-9]{10,}', '[clave quitada]', 'g');        -- Stripe
  t := regexp_replace(t, '\m(sb_secret|sb_publishable|sbp)_[A-Za-z0-9_-]{10,}', '[clave quitada]', 'g'); -- Supabase
  t := regexp_replace(t, '\m(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}', '[clave quitada]', 'g');
  t := regexp_replace(t, '\mgithub_pat_[A-Za-z0-9_]{20,}', '[clave quitada]', 'g');
  t := regexp_replace(t, '\mxox[abprs]-[A-Za-z0-9-]{10,}', '[clave quitada]', 'g');
  t := regexp_replace(t, '\mAKIA[0-9A-Z]{16}\M', '[clave quitada]', 'g');
  t := regexp_replace(t, '\mAIza[0-9A-Za-z_-]{35}', '[clave quitada]', 'g');
  t := regexp_replace(t, '\meyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', '[clave quitada]', 'g');
  -- «Bearer …» (encabezados HTTP) y usuario:contraseña dentro de una URL (postgres://u:clave@host).
  t := regexp_replace(t, '\m(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}', '\1 [clave quitada]', 'gi');
  t := regexp_replace(t, '(://[^/\s:@]+:)[^@\s/]+@', '\1[clave quitada]@', 'g');
  -- Con etiqueta: «clave: valor», «password = "valor"», «"token": "valor"»… Se queda la etiqueta; se va el valor
  -- entre comillas o, sin comillas, hasta el fin de la línea (mejor tapar de más que dejar pasar media clave).
  t := regexp_replace(t,
    '(\m(clave|contraseña|contrasena|password|passwd|pwd|token|secret|secreto|api[ _-]?key|apikey)\M["'']?\s*[:=]\s*)("[^"\r\n]*"|''[^''\r\n]*''|`[^`\r\n]*`|[^\r\n]+)',
    '\1[clave quitada]', 'gi');
  return t;
end;
$$;

-- Recorre un JSON y tapa cada texto adentro (las claves del JSON no se tocan).
create or replace function public.tapar_claves(j jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare r jsonb; k text; v jsonb;
begin
  if j is null then return null; end if;
  case jsonb_typeof(j)
    when 'string' then return to_jsonb(public.tapar_texto(j #>> '{}'));
    when 'object' then
      r := '{}'::jsonb;
      for k, v in select * from jsonb_each(j) loop r := r || jsonb_build_object(k, public.tapar_claves(v)); end loop;
      return r;
    when 'array' then
      select coalesce(jsonb_agg(public.tapar_claves(e) order by n), '[]'::jsonb) into r
        from jsonb_array_elements(j) with ordinality as x(e, n);
      return r;
    else return j;
  end case;
end;
$$;

-- 5. Qué campos no cuentan como cambio ---------------------------------------------------------------------------
-- Los que se calculan solos (busqueda, actualizado_en, las propiedades propias) y compartido_en, que se propaga solo
-- al mover algo a un proyecto compartido (el cambio real es el de padre_id, que sí se anota).

create or replace function public.historial_ignorar(tabla text) returns text[]
language sql immutable set search_path = '' as $$
  select case tabla
    when 'nodos' then array['busqueda', 'actualizado_en', 'creado_quien', 'creado_canal', 'editado_por', 'editado_quien',
                            'ediciones', 'archivado_en', 'abierto_en', 'compartido_en']
    when 'conexiones' then array['compartido_en']
    when 'disposiciones' then array['actualizado']
    else array[]::text[] end
$$;

-- Los campos que cambiaron entre dos filas (sin los ignorados): {campo: [antes, después]}.
create or replace function public.historial_diferencia(viejo jsonb, nuevo jsonb, ignorar text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_array(viejo -> k, nuevo -> k)), '{}'::jsonb)
  from (select jsonb_object_keys(nuevo) as k) x
  where not (k = any (ignorar)) and (viejo -> k) is distinct from (nuevo -> k)
$$;

-- 6. Propiedades propias del nodo (BEFORE: corre después de nodos_actualizado_en, por orden alfabético) -----------

create or replace function public.nodos_propias() returns trigger
language plpgsql set search_path = '' as $$
declare cambios jsonb;
begin
  if coalesce(current_setting('centro.sin_historial', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    -- Al deshacer un borrado vuelve la fila tal cual era (con quién la creó y cuántas veces se cambió).
    if coalesce(current_setting('centro.deshace', true), '') <> '' and new.creado_quien is not null then return new; end if;
    new.creado_quien  := public.historial_quien();
    new.creado_canal  := public.historial_canal();
    new.editado_por   := auth.uid();
    new.editado_quien := new.creado_quien;
    new.ediciones     := 0;
    new.archivado_en  := case when new.archivado then now() end;
    new.abierto_en    := null;
    return new;
  end if;
  -- Lo propio lo pone solo la base: si alguien lo manda en un update, se ignora (si no, una IA podría reescribir
  -- su propia huella). abierto_en sí se acepta: marcar_abierto lo escribe por este mismo camino.
  new.creado_quien  := old.creado_quien;
  new.creado_canal  := old.creado_canal;
  new.editado_por   := old.editado_por;
  new.editado_quien := old.editado_quien;
  new.ediciones     := old.ediciones;
  new.archivado_en  := old.archivado_en;
  cambios := public.historial_diferencia(to_jsonb(old), to_jsonb(new), public.historial_ignorar('nodos'));
  if cambios = '{}'::jsonb then
    -- Abrir, propagar compartido_en o tocar solo lo calculado no es editar: no cambia la fecha de edición.
    new.actualizado_en := old.actualizado_en;
    return new;
  end if;
  new.editado_por   := auth.uid();
  new.editado_quien := public.historial_quien();
  new.ediciones     := old.ediciones + 1;
  if new.archivado and not old.archivado then new.archivado_en := now(); end if;
  if not new.archivado then new.archivado_en := null; end if;
  return new;
end;
$$;

drop trigger if exists nodos_propias on public.nodos;
create trigger nodos_propias before insert or update on public.nodos
  for each row execute function public.nodos_propias();

-- 7. Anotar el cambio (AFTER, en las cuatro tablas) --------------------------------------------------------------

create or replace function public.historial_anotar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  viejo jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  nuevo jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  fila  jsonb := coalesce(nuevo, viejo);
  ignorar text[] := public.historial_ignorar(tg_table_name);
  dif jsonb; a jsonb; d jsonb; a2 jsonb; d2 jsonb; k text;
  accion text; nodo uuid; otro uuid; tit text;
begin
  if coalesce(current_setting('centro.sin_historial', true), '') = 'on' then return null; end if;
  -- Se está borrando la cuenta entera (cascada desde auth.users): no hay a quién anotarle nada.
  if not exists (select 1 from auth.users u where u.id = (fila ->> 'owner_id')::uuid) then return null; end if;

  if tg_op = 'UPDATE' then
    dif := public.historial_diferencia(viejo, nuevo, ignorar);
    if dif = '{}'::jsonb then return null; end if;   -- nada que cuente (abrir, propagar, lo calculado)
    a := '{}'::jsonb; d := '{}'::jsonb;
    for k in select jsonb_object_keys(dif) loop
      a := a || jsonb_build_object(k, dif -> k -> 0);
      d := d || jsonb_build_object(k, dif -> k -> 1);
    end loop;
  elsif tg_op = 'INSERT' then
    d := nuevo - 'busqueda';
  else
    a := viejo - 'busqueda';
  end if;

  accion := case
    when tg_table_name = 'nodos' and tg_op = 'INSERT' then 'crear'
    when tg_table_name = 'nodos' and tg_op = 'DELETE' then 'borrar'
    when tg_table_name = 'nodos' and d ? 'archivado' and (d ->> 'archivado')::boolean then 'archivar'
    when tg_table_name = 'nodos' and d ? 'archivado' then 'desarchivar'
    when tg_table_name = 'conexiones' and tg_op = 'INSERT' then 'conectar'
    when tg_table_name = 'conexiones' and tg_op = 'DELETE' then 'desconectar'
    when tg_table_name = 'conexiones' and d ? 'valido_hasta' and d -> 'valido_hasta' <> 'null'::jsonb then 'desconectar'
    when tg_op = 'INSERT' then 'crear'
    when tg_op = 'DELETE' then 'borrar'
    else 'editar' end;

  case tg_table_name
    when 'nodos'      then nodo := (fila ->> 'id')::uuid;
    when 'conexiones' then nodo := (fila ->> 'origen_id')::uuid; otro := (fila ->> 'destino_id')::uuid;
    when 'registros'  then nodo := coalesce((fila ->> 'nodo_id')::uuid, (viejo ->> 'nodo_id')::uuid); otro := (fila ->> 'otro_id')::uuid;
    else null;
  end case;
  if tg_table_name = 'nodos' then tit := fila ->> 'titulo';
  elsif nodo is not null then select n.titulo into tit from public.nodos n where n.id = nodo;
  end if;

  a2 := public.tapar_claves(a);
  d2 := public.tapar_claves(d);

  insert into public.historial (owner_id, autor_id, quien, canal, conversacion, tanda, tabla, fila, nodo_id, otro_id,
                                titulo, accion, antes, despues, tapados, deshace)
  values ((fila ->> 'owner_id')::uuid, (select u.id from auth.users u where u.id = auth.uid()), public.historial_quien(), public.historial_canal(),
          public.historial_encabezado('x-centro-conversacion'), txid_current(), tg_table_name,
          case when tg_table_name = 'disposiciones' then fila ->> 'apartado' else fila ->> 'id' end,
          nodo, otro, left(public.tapar_texto(tit), 200), accion, a2, d2,
          array(select k2 from (select jsonb_object_keys(coalesce(a, '{}'::jsonb)) as k2) z
                 where (a2 -> k2) is distinct from (a -> k2)),
          nullif(current_setting('centro.deshace', true), '')::bigint);
  return null;
end;
$$;

drop trigger if exists nodos_historial on public.nodos;
create trigger nodos_historial after insert or update or delete on public.nodos
  for each row execute function public.historial_anotar();
drop trigger if exists conexiones_historial on public.conexiones;
create trigger conexiones_historial after insert or update or delete on public.conexiones
  for each row execute function public.historial_anotar();
drop trigger if exists registros_historial on public.registros;
create trigger registros_historial after insert or update or delete on public.registros
  for each row execute function public.historial_anotar();
drop trigger if exists disposiciones_historial on public.disposiciones;
create trigger disposiciones_historial after insert or update or delete on public.disposiciones
  for each row execute function public.historial_anotar();

-- Las funciones de adentro no se llaman desde afuera.
revoke execute on function public.historial_anotar() from public, anon, authenticated;
revoke execute on function public.nodos_propias() from public, anon, authenticated;

-- 8. Deshacer --------------------------------------------------------------------------------------------------------
-- deshacer(ids): deshace esos cambios (uno, o una conversación o tanda entera). Corre con los permisos de quien lo
-- pide (security invoker): la seguridad por fila de siempre manda. Antes revisa:
--  - conflictos: si después alguien cambió esa misma cosa (un cambio del historial que no está en la lista),
--    avisa y no hace nada, salvo que se pida forzar;
--  - claves tapadas: ese valor ya no existe. En una edición se devuelven los demás campos y esos se avisan; un
--    borrado con claves tapadas no se devuelve (quedaría «[clave quitada]» en la nota) salvo que se pida forzar.
-- El propio deshacer queda en el historial (con `deshace`), así que también se puede deshacer.
-- Orden: primero vuelven las filas borradas (nodos antes que conexiones y registros, del más viejo al más nuevo,
-- así una carpeta vuelve antes que lo de adentro), después se revierten las ediciones (de la más nueva a la más
-- vieja) y al final se borra lo que se había creado (de lo más nuevo a lo más viejo).

create or replace function public.historial_clave(tabla text) returns text
language sql immutable set search_path = '' as $$
  select case tabla when 'disposiciones' then 'apartado' else 'id' end
$$;

create or replace function public.deshacer(ids bigint[], forzar boolean default false) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  e public.historial;
  conflictos jsonb := '[]'::jsonb;
  saltados jsonb := '[]'::jsonb;
  hechos int := 0; n int;
  cols text; filtro text;
begin
  if ids is null or cardinality(ids) = 0 then return jsonb_build_object('ok', true, 'deshechos', 0); end if;
  if cardinality(ids) > 2000 then raise exception 'Son demasiados cambios de una vez (máximo 2000).'; end if;
  if (select count(*) from public.historial h where h.id = any (ids)) <> cardinality(ids) then
    raise exception 'Algún cambio no existe o no es tuyo.';
  end if;

  -- Conflictos: un cambio posterior a la misma fila que no se está deshaciendo.
  select coalesce(jsonb_agg(distinct jsonb_build_object('id', p.id, 'tabla', p.tabla, 'fila', p.fila,
                    'titulo', p.titulo, 'accion', p.accion, 'quien', p.quien, 'cuando', p.cuando)), '[]'::jsonb)
    into conflictos
    from public.historial h
    join public.historial p on p.tabla = h.tabla and p.fila = h.fila and p.owner_id = h.owner_id and p.id > h.id
   where h.id = any (ids) and not (p.id = any (ids));
  if jsonb_array_length(conflictos) > 0 and not forzar then
    return jsonb_build_object('ok', false, 'deshechos', 0, 'conflictos', conflictos,
      'mensaje', 'Alguien cambió esto después. Revisa la lista; para deshacer igual, pide forzar.');
  end if;

  -- Lo que tiene claves tapadas en lo que habría que devolver: se avisa (campos que no vuelven).
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'titulo', h.titulo, 'accion', h.accion, 'campos', to_jsonb(h.tapados), 'motivo', 'claves tapadas',
                    'devuelto', h.despues is null and forzar)), '[]'::jsonb)
    into saltados from public.historial h
   where h.id = any (ids) and h.antes is not null and exists (select 1 from unnest(h.tapados) t where h.antes ? t);

  -- 1) Volver a poner lo borrado.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.despues is null and h.antes is not null
              and (forzar or not exists (select 1 from unnest(h.tapados) t where h.antes ? t))
            order by (h.tabla = 'nodos') desc, h.id asc loop
    perform set_config('centro.deshace', e.id::text, true);
    select string_agg(format('%I', k), ', ') into cols
      from jsonb_object_keys(e.antes) k
     where exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = e.tabla
                     and c.column_name = k and c.is_generated = 'NEVER' and c.identity_generation is null);
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)
                    on conflict do nothing', e.tabla, cols, cols, e.tabla) using e.antes;
    get diagnostics n = row_count;
    if n > 0 then hechos := hechos + 1;
    else saltados := saltados || jsonb_build_object('id', e.id, 'titulo', e.titulo, 'accion', e.accion, 'motivo', 'ya existe');
    end if;
  end loop;

  -- 2) Revertir las ediciones.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.antes is not null and h.despues is not null
            order by h.id desc loop
    select string_agg(format('%I', k), ', ') into cols from jsonb_object_keys(e.antes) k where not (k = any (e.tapados));
    continue when cols is null;   -- solo cambiaron campos con claves tapadas
    perform set_config('centro.deshace', e.id::text, true);
    filtro := case when e.tabla = 'disposiciones' then 'owner_id = $3 and apartado = $2' else 'id = $2::uuid' end;
    execute format('update public.%I set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1)) where %s',
                   e.tabla, cols, cols, e.tabla, filtro) using e.antes, e.fila, e.owner_id;
    hechos := hechos + 1;
  end loop;

  -- 3) Borrar lo creado.
  for e in select h.* from public.historial h
            where h.id = any (ids) and h.antes is null and h.despues is not null
            order by h.id desc loop
    perform set_config('centro.deshace', e.id::text, true);
    filtro := case when e.tabla = 'disposiciones' then 'owner_id = $2 and apartado = $1' else 'id = $1::uuid' end;
    begin
      execute format('delete from public.%I where %s', e.tabla, filtro) using e.fila, e.owner_id;
      hechos := hechos + 1;
    exception when foreign_key_violation then
      -- Una carpeta creada que ya tiene cosas adentro: no se borra (se avisa).
      saltados := saltados || jsonb_build_object('id', e.id, 'titulo', e.titulo, 'accion', e.accion, 'motivo', 'tiene cosas adentro');
    end;
  end loop;

  perform set_config('centro.deshace', '', true);
  return jsonb_build_object('ok', true, 'deshechos', hechos, 'conflictos', conflictos, 'saltados', saltados);
end;
$$;
revoke execute on function public.deshacer(bigint[], boolean) from public, anon;
grant execute on function public.deshacer(bigint[], boolean) to authenticated;

-- 9. Abrir, olvidar y archivar --------------------------------------------------------------------------------------

-- Marca que se abrió un nodo (ficha en la web o ver_nodo en el MCP). No es un cambio: no se anota ni cambia la
-- fecha de edición. Corre con los permisos de quien lo abre: si no puede editarlo, no pasa nada.
create or replace function public.marcar_abierto(nodo uuid) returns void
language sql security invoker set search_path = '' as $$
  update public.nodos set abierto_en = now() where id = nodo
$$;
revoke execute on function public.marcar_abierto(uuid) from public, anon;
grant execute on function public.marcar_abierto(uuid) to authenticated;

-- «Olvida lo de X»: borra de verdad el historial de esos nodos (también lo archivado). Solo el dueño.
create or replace function public.olvidar_historial(nodos uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Se necesita iniciar sesión.'; end if;
  delete from public.historial h
   where h.owner_id = auth.uid() and (h.nodo_id = any (nodos) or h.otro_id = any (nodos));
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.olvidar_historial(uuid[]) from public, anon;
grant execute on function public.olvidar_historial(uuid[]) to authenticated;

-- Lo de más de 6 meses se archiva (Agustín, 15-dic: archivar, no borrar). Lo corre pg_cron el día 1 de cada mes.
create or replace function public.archivar_historial() returns integer
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.historial set archivado = true where not archivado and cuando < now() - interval '6 months';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.archivar_historial() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('archivar-historial', '17 4 1 * *', 'select public.archivar_historial()');
  end if;
end $$;
