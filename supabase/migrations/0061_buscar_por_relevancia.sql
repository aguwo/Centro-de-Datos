-- Buscar por relevancia en el centro: primero lo que mejor calza, no lo último que se editó.
--   · El título pesa más que el contenido. De un título con «. Detalle: …» cuenta como título solo lo de antes.
--   · Lo que dice el contenido vale menos mientras más larga es la nota: una gigante no gana por mencionar de todo.
--   · Una palabra rara pesa más que una que está en todas partes, y no hacen falta tildes.
--   · Si a algo le falta una palabra, sale más abajo y dice cuál le falta.
-- No cambia la tabla nodos ni su columna busqueda. Lo ya calculado de cada nodo vive aparte, en nodos_indice, y se mantiene
-- solo: calcularlo en cada búsqueda tardaba hasta 3 segundos, y una columna nueva en nodos saldría en el historial como un
-- cambio de la persona. (Se puede pegar dos veces sin error.)

-- Sin tildes, en minúsculas y con espacios en vez de signos: así «calce.mjs» se encuentra por «calce».
create or replace function public.buscar_plano(t text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.translate(pg_catalog.lower(coalesce(t, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
    '[^[:alnum:]]+', ' ', 'g'));
$$;

-- El título de verdad: lo de antes de «. Detalle:» (los pasos de un plan llevan todo el detalle en el título).
create or replace function public.buscar_titulo(t text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select pg_catalog.regexp_replace(coalesce(t, ''), '\.\s+Detalle:.*$', '');
$$;

-- Un texto tan largo que no cabe en el índice (cerca de un millón de letras) se indexa solo por su comienzo: guardar la
-- nota nunca falla por esto.
create or replace function public.buscar_vector(titulo text, contenido text)
returns tsvector language plpgsql immutable set search_path = '' as $$
declare
  de_titulo tsvector := pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, public.buscar_plano(public.buscar_titulo(titulo))), 'A');
  resto text := public.buscar_plano(pg_catalog.substr(coalesce(titulo, ''), pg_catalog.length(public.buscar_titulo(titulo)) + 1) || ' ' || coalesce(contenido, ''));
begin
  return de_titulo || pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, resto);
exception when program_limit_exceeded then
  return pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, public.buscar_plano(left(public.buscar_titulo(titulo), 2000))), 'A')
      || pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, left(resto, 200000));
end;
$$;

create table if not exists public.nodos_indice (
  nodo_id uuid primary key references public.nodos (id) on delete cascade,
  titulo  text not null,     -- el título sin tildes ni signos
  vector  tsvector not null
);
alter table public.nodos_indice enable row level security;
-- Se ve lo de los nodos que se pueden ver; nadie lo escribe a mano.
drop policy if exists nodos_indice_ver on public.nodos_indice;
create policy nodos_indice_ver on public.nodos_indice for select to authenticated
  using (exists (select 1 from public.nodos n where n.id = nodo_id));
revoke all on public.nodos_indice from public, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on public.nodos_indice from anon; end if;
end $$;
grant select on public.nodos_indice to authenticated;

create or replace function public.nodos_indice_al_dia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.nodos_indice (nodo_id, titulo, vector)
  values (new.id, public.buscar_plano(public.buscar_titulo(new.titulo)), public.buscar_vector(new.titulo, new.contenido))
  on conflict (nodo_id) do update set titulo = excluded.titulo, vector = excluded.vector;
  return null;
end;
$$;
revoke all on function public.nodos_indice_al_dia() from public;

drop trigger if exists nodos_indice_al_dia on public.nodos;
create trigger nodos_indice_al_dia after insert or update of titulo, contenido on public.nodos
  for each row execute function public.nodos_indice_al_dia();

-- Lo que ya existía.
insert into public.nodos_indice (nodo_id, titulo, vector)
select n.id, public.buscar_plano(public.buscar_titulo(n.titulo)), public.buscar_vector(n.titulo, n.contenido) from public.nodos n
on conflict (nodo_id) do update set titulo = excluded.titulo, vector = excluded.vector;

-- security invoker: manda la seguridad por fila, cada cuenta ve solo lo suyo y lo compartido con ella.
-- total: cuántos calzan (con todas las palabras o con las que más pesan), para decir cuántos quedaron fuera.
create or replace function public.buscar_nodos(
  p_texto text default null, p_tipo text default null, p_estado text default null,
  p_archivados boolean default false, p_dentro uuid default null, p_limite integer default 20
)
returns table (id uuid, puntaje real, faltan text[], total bigint)
language sql stable security invoker set search_path = '' as $$
  with recursive
  pedido as materialized (
    select public.buscar_plano(left(p_texto, 300)) as plano,
      -- Comillas, «or» y -palabra siguen valiendo: con ellas solo sale lo que las cumple.
      -- Los signos de adentro de una palabra pasan a espacios, como en el índice: "calce.mjs" es la frase "calce mjs".
      case when p_texto ~* '"|(^|\s)-[[:alnum:]]*[[:alpha:]]|\sor\s' then pg_catalog.websearch_to_tsquery('pg_catalog.spanish',
        pg_catalog.regexp_replace(pg_catalog.regexp_replace(
          pg_catalog.translate(pg_catalog.lower(left(p_texto, 300)), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
          '(^|\s)-([[:alnum:]]+([^[:alnum:]\s"]+[[:alnum:]]+)+)', '\1-"\2"', 'g'),
          '([[:alnum:]])[^[:alnum:]\s"]+(?=[[:alnum:]])', '\1 ', 'g')) end as estricto
  ),
  -- Cada palabra pedida, como la entiende el índice (sin «de», «la», «el»…), y cómo la escribió la persona.
  palabras as materialized (
    select l.lexema, pg_catalog.quote_literal(l.lexema)::tsquery as q, (pg_catalog.quote_literal(l.lexema) || ':A')::tsquery as q_titulo, min(w.palabra) as escrita
    from pedido p, pg_catalog.regexp_split_to_table(p.plano, ' ') as w(palabra),
      lateral pg_catalog.unnest(pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, w.palabra)) as l(lexema, positions, weights)
    where p.estricto is null or w.palabra <> 'or' and l.lexema = any (pg_catalog.tsvector_to_array(pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig,
      public.buscar_plano(pg_catalog.regexp_replace(left(p_texto, 300), '(^|\s)-("[^"]*"|\S+)', ' ', 'g')))))
    group by l.lexema
  ),
  alguna as materialized (select pg_catalog.string_agg(pg_catalog.quote_literal(lexema), ' | ')::tsquery as q from palabras),
  -- Dentro de una carpeta, a cualquier profundidad. union (sin all) corta si hubiera un ciclo.
  adentro as (
    select n.id from public.nodos n where n.padre_id = p_dentro
    union
    select n.id from adentro a join public.nodos n on n.padre_id = a.id
  ),
  elegidos as materialized (
    select n.id, n.padre_id, n.actualizado_en, i.vector as v, i.titulo as titulo_plano
    from public.nodos n join public.nodos_indice i on i.nodo_id = n.id cross join pedido p cross join alguna g
    where p.plano <> '' and n.archivado = p_archivados
      and (i.vector @@ g.q or (g.q is null and p.estricto is not null) or (pg_catalog.length(p.plano) >= 3 and pg_catalog.strpos(i.titulo, p.plano) > 0))
      and (p.estricto is null or i.vector @@ p.estricto)
      and (p_estado is null or n.estado = p_estado)
      and (p_tipo is null or exists (select 1 from public.tipos t where t.id = n.tipo_id and t.clave = p_tipo))
      and (p_dentro is null or n.id in (select a.id from adentro a))
  ),
  -- Las carpetas de arriba también dicen de qué trata: «Kulpem estilo» encuentra «Estilo visual» dentro de Kulpem.
  arriba as (
    select e.id, e.padre_id, 1 as nivel, ''::text as titulos from elegidos e
    union all
    select a.id, n.padre_id, a.nivel + 1, a.titulos || ' ' || public.buscar_titulo(n.titulo)
    from arriba a join public.nodos n on n.id = a.padre_id where a.nivel < 12
  ),
  rutas as materialized (
    select distinct on (a.id) a.id, pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, public.buscar_plano(a.titulos)) as v
    from arriba a order by a.id, a.nivel desc
  ),
  pesos as materialized (
    select w.lexema, w.q, w.q_titulo, w.escrita,
      pg_catalog.ln(1 + (select count(*) from public.nodos n where n.archivado = p_archivados)::float8
        / (1 + (select count(*) from elegidos e where e.v @@ w.q))) as peso
    from palabras w
  ),
  calces as materialized (
    select e.id, w.peso, w.escrita, e.v @@ w.q_titulo as en_titulo, e.v @@ w.q as en_nodo, r.v @@ w.q as en_ruta,
      -- Cuánto lo nombra el contenido, de 0 a 1, menos mientras más larga es la nota.
      least(1, 12 * pg_catalog.ts_rank(e.v, w.q)) / (1 + pg_catalog.ln(1 + pg_catalog.length(e.v) / 150.0)) as en_contenido
    from elegidos e join rutas r on r.id = e.id cross join pesos w
  ),
  sumas as materialized (
    select c.id,
      sum(c.peso * case when c.en_titulo then 1 else greatest(case when c.en_nodo then 0.15 + 0.45 * c.en_contenido else 0 end,
        case when c.en_ruta then 0.3 else 0 end) end) / sum(c.peso) as calza,
      sum(case when c.en_nodo or c.en_ruta then c.peso else 0 end) / sum(c.peso) as cubre,
      count(*) filter (where c.en_titulo) as del_titulo,
      pg_catalog.array_agg(c.escrita order by c.escrita) filter (where not (c.en_nodo or c.en_ruta)) as faltan
    from calces c group by c.id
  ),
  puntos as materialized (
    select e.id, e.actualizado_en, 
      -- Con comillas, «or» o -palabra, lo que salió ya cumple lo pedido: no le falta nada.
      case when p.estricto is null then coalesce(s.faltan, '{}') else '{}' end as faltan,
      case when p.estricto is null then coalesce(s.cubre, 1) else 1 end as cubre,
      (coalesce(s.calza * s.cubre, 0)
        + case when e.titulo_plano = p.plano then 0.6
               when pg_catalog.strpos(e.titulo_plano || ' ', p.plano || ' ') = 1 then 0.45
               when pg_catalog.strpos(' ' || e.titulo_plano || ' ', ' ' || p.plano || ' ') > 0 then 0.25
               when pg_catalog.strpos(e.titulo_plano, p.plano) > 0 then 0.15 else 0 end
        -- Los títulos parten por lo que son: «Wiki», «Plan», «Decisión», «Traspaso».
        + case when s.faltan is null and pg_catalog.strpos(p.plano, ' ') > 0 and pg_catalog.split_part(e.titulo_plano, ' ', 1) = pg_catalog.split_part(p.plano, ' ', 1) then 0.15 else 0 end
        -- De dos títulos con lo mismo, el que dice menos cosas aparte.
        + 0.15 * coalesce(s.del_titulo, 0) / greatest(1, pg_catalog.length(pg_catalog.to_tsvector('pg_catalog.spanish'::regconfig, e.titulo_plano)))
        + 0.03 / (1 + greatest(0, extract(epoch from pg_catalog.now() - e.actualizado_en)) / 2592000.0))::real as puntaje
    from elegidos e left join sumas s on s.id = e.id cross join pedido p
  ),
  -- Lo que le falta más de la mitad de lo pedido no cuenta, salvo que no haya nada mejor.
  buenos as (
    select * from puntos u where u.cubre >= 0.5 or not exists (select 1 from puntos x where x.cubre >= 0.5)
  ),
  -- Sin texto: lo último que cambió, como siempre.
  sin_texto as (
    select n.id, n.actualizado_en from public.nodos n, pedido p
    where p.plano = '' and n.archivado = p_archivados
      and (p_estado is null or n.estado = p_estado)
      and (p_tipo is null or exists (select 1 from public.tipos t where t.id = n.tipo_id and t.clave = p_tipo))
      and (p_dentro is null or n.id in (select a.id from adentro a))
  ),
  todos as (
    select b.id, b.puntaje, b.faltan, b.actualizado_en from buenos b
    union all
    select s.id, null::real, '{}'::text[], s.actualizado_en from sin_texto s
  )
  select t.id, t.puntaje, t.faltan, count(*) over () from todos t
  order by t.puntaje desc nulls last, t.actualizado_en desc, t.id
  limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

revoke all on function public.buscar_nodos(text, text, text, boolean, uuid, integer) from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke all on function public.buscar_nodos(text, text, text, boolean, uuid, integer) from anon; end if;
end $$;
grant execute on function public.buscar_nodos(text, text, text, boolean, uuid, integer) to authenticated;

notify pgrst, 'reload schema';
