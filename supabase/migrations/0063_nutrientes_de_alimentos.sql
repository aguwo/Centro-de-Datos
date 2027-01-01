-- El alimento, con sus propiedades justas: a la vista quedan las calorías, los macros y la porción. Lo demás es «opcional»:
-- existe y se puede escribir, pero la web lo muestra solo si tiene un valor o si lo pides.
--   grupo despensa    lo de la compra (ya existía; quien lo usa lo sigue viendo igual)
--   grupo nutrientes  lo que trae Open Food Facts, por 100 g. La clave dice la unidad: _mg_ miligramos, _ug_ microgramos; sin
--                     nada, gramos. Un dato que falta no se guarda: no es cero.
-- No toca ningún alimento guardado. Se puede pegar las veces que quieras: la segunda no cambia nada.
begin;

with nuevas(p, orden) as (
  select jsonb_build_object('clave', clave, 'nombre', nombre, 'tipo', 'numero', 'opcional', true, 'grupo', 'nutrientes'), orden
  from (values
    ('azucares_100g', 'Azúcares/100g (g)', 1),
    ('azucares_anadidos_100g', 'Azúcares añadidos/100g (g)', 2),
    ('fibra_100g', 'Fibra/100g (g)', 3),
    ('grasa_saturada_100g', 'Grasa saturada/100g (g)', 4),
    ('grasa_trans_100g', 'Grasa trans/100g (g)', 5),
    ('sal_100g', 'Sal/100g (g)', 6),
    ('sodio_mg_100g', 'Sodio/100g (mg)', 7),
    ('colesterol_mg_100g', 'Colesterol/100g (mg)', 8),
    ('potasio_mg_100g', 'Potasio/100g (mg)', 9),
    ('calcio_mg_100g', 'Calcio/100g (mg)', 10),
    ('hierro_mg_100g', 'Hierro/100g (mg)', 11),
    ('magnesio_mg_100g', 'Magnesio/100g (mg)', 12),
    ('vitamina_c_mg_100g', 'Vitamina C/100g (mg)', 13),
    ('vitamina_d_ug_100g', 'Vitamina D/100g (µg)', 14),
    ('vitamina_b12_ug_100g', 'Vitamina B12/100g (µg)', 15)) v(clave, nombre, orden))
update public.tipos t
set propiedades = coalesce((
    select jsonb_agg(case when p->>'clave' in ('macro', 'despensa', 'compra', 'cantidad_compra')
                          then p || '{"opcional":true,"grupo":"despensa"}' else p end order by i)
    from jsonb_array_elements(t.propiedades) with ordinality as e(p, i)), '[]'::jsonb)
  || coalesce((
    select jsonb_agg(n.p order by n.orden) from nuevas n
    where not exists (select 1 from jsonb_array_elements(t.propiedades) x where x->>'clave' = n.p->>'clave')), '[]'::jsonb)
where t.clave = 'alimento' and t.owner_id is null;

commit;
