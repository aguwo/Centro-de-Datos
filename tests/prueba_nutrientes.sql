-- El alimento (SQL 0063): las de siempre quedan igual y en su orden, la compra pasa a opcional y cada nutriente entra una vez.
do $$
declare p jsonb; claves text[];
begin
  select propiedades into strict p from public.tipos where clave = 'alimento' and owner_id is null;
  select array_agg(x->>'clave' order by i) into claves from jsonb_array_elements(p) with ordinality e(x, i);
  assert claves[1:10] = array['macro','kcal_100g','prot_100g','carb_100g','grasa_100g','porcion','porcion_g','despensa','compra','cantidad_compra'], claves::text;
  assert cardinality(claves) = 25 and (select count(distinct c) from unnest(claves) c) = 25, claves::text;
  assert (select count(*) from jsonb_array_elements(p) x where x->>'grupo' = 'despensa' and (x->>'opcional')::boolean) = 4;
  assert (select count(*) from jsonb_array_elements(p) x where x->>'grupo' = 'nutrientes' and (x->>'opcional')::boolean) = 15;
  assert not exists (select 1 from jsonb_array_elements(p) x where x->>'clave' = 'kcal_100g' and x ? 'opcional');
end $$;
