-- Paso 130: el árbol se guarda, ya no se adivina.
--
-- Hasta ahora la vista «arbol» (paso 19) calculaba en qué caja está cada cosa mirando sus conexiones
-- pertenece_a / trata_sobre y el «nivel» de cada tipo. Funcionaba, pero el padre se adivinaba: lo que
-- se creaba sin conexión quedaba suelto, si había dos cajas posibles decidía el alfabeto, y un proyecto
-- no podía ir dentro de otro proyecto.
-- Ahora cada nodo dice dónde está, en una columna:
--   nodos.padre_id  la carpeta donde está (una sola).
--   nodos.orden     su lugar dentro de la carpeta (con decimales: entre 1 y 2 cabe 1.5, sin renumerar).
--   tipos.contiene  qué tipos acepta adentro ('*' = cualquiera). Reemplaza a «nivel».
-- Las demás relaciones (trata_sobre, aporta_a, bloqueado_por, usa) siguen siendo conexiones del grafo.
--
-- Nadie ve diferencia: padre_id se llena con lo mismo que hoy muestra la vista, y un puente mantiene
-- padre_id al día cuando la web, EV@ o el MCP todavía crean conexiones pertenece_a / trata_sobre.
-- El puente se quita en el paso 133, cuando todos escriban padre_id directo.

-- 1. Las columnas nuevas.
alter table public.nodos
  add column padre_id uuid references public.nodos (id),  -- sin «on delete»: no se puede borrar una carpeta con cosas adentro
  add column orden    double precision;                   -- vacío = al final, por tipo y nombre como hoy
create index nodos_padre_idx on public.nodos (owner_id, padre_id, orden);

alter table public.tipos add column contiene text[];

-- 2. contiene sale de la regla de hoy (un tipo contiene a los de nivel mayor o sin nivel), más dos cosas
--    que «nivel» no dejaba: un tópico dentro de otro tópico y un proyecto dentro de otro proyecto.
--    Un área acepta cualquier cosa.
update public.tipos t set contiene = case
  when t.nivel = 0 then array['*']
  else array(
    select o.clave from public.tipos o
    where (o.owner_id is null or o.owner_id = t.owner_id)
      and (o.nivel is null or o.nivel > t.nivel or (o.clave = t.clave and t.clave in ('topico', 'proyecto')))
    order by o.orden)
  end
where t.nivel is not null;

-- 3. ¿Puede algo de este tipo ir dentro de esta carpeta? Una sola regla: la usan el trigger, el puente
--    y el relleno.
create function public.cabe_en(p_tipo uuid, p_padre uuid) returns boolean
language sql stable as $$
  select coalesce('*' = any (tp.contiene) or th.clave = any (tp.contiene), false)
  from public.tipos th, public.nodos p join public.tipos tp on tp.id = p.tipo_id
  where th.id = p_tipo and p.id = p_padre;
$$;

-- 4. La caja que hoy adivina la vista para un nodo: de sus conexiones pertenece_a / trata_sobre
--    vigentes, la caja que lo acepta y es más específica (nivel más alto); si empatan, pertenece_a y
--    después el alfabeto. Sirve para llenar padre_id ahora y para el puente.
create function public.padre_por_conexiones(p_nodo uuid) returns uuid
language sql stable as $$
  select c.destino_id
  from public.nodos n
  join public.conexiones c on c.origen_id = n.id and c.valido_hasta is null
                          and c.relacion in ('pertenece_a', 'trata_sobre')
  join public.nodos d on d.id = c.destino_id and not d.archivado
  join public.tipos td on td.id = d.tipo_id
  where n.id = p_nodo and public.cabe_en(n.tipo_id, d.id)
  order by td.nivel desc nulls last, c.relacion = 'pertenece_a' desc, d.titulo
  limit 1;
$$;

-- 5. Llenar padre_id con lo de hoy (también lo archivado, para que vuelva a su lugar si se desarchiva).
--    Si eso armara un ciclo (A dentro de B y B dentro de A), el que cierra el ciclo queda suelto.
--    Mientras se llena se apaga el reloj de «actualizado_en»: mover algo de carpeta aquí no es editarlo.
alter table public.nodos disable trigger nodos_actualizado_en;
update public.nodos n set padre_id = public.padre_por_conexiones(n.id);

with recursive subida as (
  select id, padre_id, array[id] as camino, false as ciclo from public.nodos where padre_id is not null
  union all
  select s.id, n.padre_id, s.camino || n.id, n.padre_id = any (s.camino || n.id)
  from subida s join public.nodos n on n.id = s.padre_id
  where n.padre_id is not null and not s.ciclo
)
update public.nodos n set padre_id = null from subida s where s.ciclo and s.id = n.id;
alter table public.nodos enable trigger nodos_actualizado_en;

-- 6. La regla vive en la base: nadie (web, MCP, EV@) puede dejar algo en una carpeta que no lo acepta,
--    en una carpeta de otro usuario o dentro de sí mismo.
create function public.revisar_padre() returns trigger
language plpgsql as $$
begin
  if new.padre_id is null then return new; end if;
  if not exists (select 1 from public.nodos p where p.id = new.padre_id and p.owner_id = new.owner_id) then
    raise exception 'La carpeta no existe o es de otro usuario';
  end if;
  if not public.cabe_en(new.tipo_id, new.padre_id) then
    raise exception 'Ahí no va: «%» no acepta ese tipo adentro', (select titulo from public.nodos where id = new.padre_id);
  end if;
  if exists (
    with recursive arriba as (
      select new.padre_id as id
      union all
      select n.padre_id from public.nodos n join arriba a on n.id = a.id where n.padre_id is not null
    )
    select 1 from arriba where id = new.id
  ) then
    raise exception 'No se puede meter algo dentro de sí mismo';
  end if;
  return new;
end;
$$;

create trigger nodos_revisar_padre
  before insert or update of padre_id, tipo_id on public.nodos
  for each row execute function public.revisar_padre();

-- 7. El puente (temporal, se quita en el paso 133), para lo que todavía crea conexiones en vez de
--    escribir padre_id:
--    * una pertenece_a nueva mete el nodo en esa caja (si la acepta);
--    * una trata_sobre nueva solo lo mete si estaba suelto (si no, es una referencia cruzada);
--    * cerrar la conexión de la caja donde está lo deja en la siguiente que le quede, o suelto.
create function public.puente_padre() returns trigger
language plpgsql as $$
begin
  if new.relacion not in ('pertenece_a', 'trata_sobre') then return null; end if;
  if new.valido_hasta is null then
    update public.nodos n set padre_id = new.destino_id
    where n.id = new.origen_id and n.padre_id is distinct from new.destino_id
      and (new.relacion = 'pertenece_a' or n.padre_id is null)
      and public.cabe_en(n.tipo_id, new.destino_id);
  else
    update public.nodos n set padre_id = public.padre_por_conexiones(n.id)
    where n.id = new.origen_id and n.padre_id = new.destino_id;
  end if;
  return null;
end;
$$;

create trigger conexiones_puente_padre
  after insert or update of valido_hasta on public.conexiones
  for each row execute function public.puente_padre();

-- 8. La vista arbol: mismas columnas que antes, pero ahora solo sigue padre_id.
--    Raíz = lo que no tiene padre, o cuyo padre está archivado (así nada desaparece del árbol).
create or replace view public.arbol with (security_invoker = true) as
with recursive
vivos as (
  select n.id, n.titulo, n.estado, n.fecha, n.padre_id, n.orden, t.clave as tipo, t.modulo, t.orden as orden_tipo
  from public.nodos n join public.tipos t on t.id = n.tipo_id
  where not n.archivado
),
r as (
  select v.id, v.titulo, v.tipo, v.modulo, v.orden_tipo, v.estado, v.fecha, null::uuid as padre_id,
         0 as profundidad, v.titulo as ruta, array[v.id] as camino
  from vivos v
  where v.padre_id is null or not exists (select 1 from vivos p where p.id = v.padre_id)
  union all
  select v.id, v.titulo, v.tipo, v.modulo, v.orden_tipo, v.estado, v.fecha, v.padre_id,
         r.profundidad + 1, r.ruta || ' / ' || v.titulo, r.camino || v.id
  from r join vivos v on v.padre_id = r.id
)
select id, titulo, tipo, modulo, orden_tipo as orden, estado, fecha, padre_id, profundidad, ruta, camino from r;

-- 9. Una Bandeja para cada usuario: el área donde cae lo que todavía no tiene lugar.
--    Todo lo que hoy está suelto (salvo las áreas) entra ahí, para ordenarlo con calma.
insert into public.nodos (owner_id, tipo_id, titulo)
select distinct n.owner_id, a.id, 'Bandeja'
from public.nodos n
join public.tipos a on a.clave = 'area' and a.owner_id is null
where not exists (
  select 1 from public.nodos b join public.tipos tb on tb.id = b.tipo_id
  where b.owner_id = n.owner_id and tb.clave = 'area' and b.titulo = 'Bandeja' and not b.archivado
);

alter table public.nodos disable trigger nodos_actualizado_en;
update public.nodos n set padre_id = b.id
from public.tipos t, public.nodos b join public.tipos tb on tb.id = b.tipo_id
where t.id = n.tipo_id and t.clave <> 'area' and n.padre_id is null and not n.archivado
  and b.owner_id = n.owner_id and tb.clave = 'area' and b.titulo = 'Bandeja' and not b.archivado;
alter table public.nodos enable trigger nodos_actualizado_en;
