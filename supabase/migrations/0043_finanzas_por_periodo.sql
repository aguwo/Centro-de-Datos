-- Paso 164: Finanzas para cualquiera, le entre la plata por semana, por mes o por año.
--   1. Categoría de gasto: «Presupuesto» y «Período» (Semanal, Mensual o Anual) en vez de «Presupuesto semanal».
--      Lo demás que tenga el tipo queda igual, después.
--   2. Las categorías que ya tenían «Presupuesto semanal» pasan a «Presupuesto» con «Período» Semanal (mismo monto).
--   3. Suscripción: el «Período» suma Semanal, y llega «Fecha de cobro» (cualquier día en que cobró o cobrará: de ahí
--      salen sus días de cobro aunque no anotes el cobro como gasto).
--   4. Revisa al final que todo quedó así (si no, avisa con un error y no cambia nada).
-- La web lee igual las dos formas, así que funciona antes y después de pegarlo.
-- (Se puede pegar las veces que quieras: la segunda no cambia nada.)

begin;

-- 1. El tipo categoría.
update public.tipos t
set propiedades = '[{"clave":"presupuesto","nombre":"Presupuesto","tipo":"numero"},
                    {"clave":"periodo","nombre":"Período","tipo":"seleccion","opciones":["Semanal","Mensual","Anual"]}]'::jsonb
  || coalesce((select jsonb_agg(p order by i) from jsonb_array_elements(t.propiedades) with ordinality as e(p, i)
               where p->>'clave' not in ('presupuesto_semanal', 'presupuesto', 'periodo')), '[]'::jsonb)
where t.clave = 'categoria';

-- 2. Las categorías con «Presupuesto semanal» (un número): ese monto, cada semana. Si ya tenían «Presupuesto», gana ese.
--    Uno vacío se borra; uno que no es número se deja como está (para no perderlo).
update public.nodos n
set props = (n.props - 'presupuesto_semanal')
  || case when (n.props->>'presupuesto_semanal') ~ '^\s*\d+(\.\d+)?\s*$' and coalesce(n.props->>'presupuesto', '') = ''
          then jsonb_build_object('presupuesto', (n.props->>'presupuesto_semanal')::numeric, 'periodo', 'Semanal')
          else '{}'::jsonb end
from public.tipos t
where t.id = n.tipo_id and t.clave = 'categoria' and n.props ? 'presupuesto_semanal'
  and ((n.props->>'presupuesto_semanal') ~ '^\s*\d+(\.\d+)?\s*$' or coalesce(btrim(n.props->>'presupuesto_semanal'), '') = '');

-- 3. El tipo suscripción: Semanal en «Período» y «Fecha de cobro» (después de «Período», si no la tiene).
update public.tipos t
set propiedades = coalesce((select jsonb_agg(case when p->>'clave' = 'periodo' then jsonb_set(p, '{opciones}', '["Semanal","Mensual","Anual"]'::jsonb) else p end order by i)
                            from jsonb_array_elements(t.propiedades) with ordinality as e(p, i)), '[]'::jsonb)
where t.clave = 'suscripcion';
update public.tipos t
set propiedades = t.propiedades || '[{"clave":"fecha_cobro","nombre":"Fecha de cobro","tipo":"fecha"}]'::jsonb
where t.clave = 'suscripcion'
  and not exists (select 1 from jsonb_array_elements(t.propiedades) as p where p->>'clave' = 'fecha_cobro');

-- 4. Revisión.
do $$
begin
  if exists (select 1 from public.tipos where clave = 'categoria'
             and (propiedades->0->>'clave' is distinct from 'presupuesto' or propiedades->1->>'clave' is distinct from 'periodo'
                  or exists (select 1 from jsonb_array_elements(propiedades) p where p->>'clave' = 'presupuesto_semanal'))) then
    raise exception 'El tipo categoría no quedó con «Presupuesto» y «Período»';
  end if;
  if exists (select 1 from public.tipos where clave = 'suscripcion'
             and not exists (select 1 from jsonb_array_elements(propiedades) p where p->>'clave' = 'fecha_cobro')) then
    raise exception 'El tipo suscripción no quedó con «Fecha de cobro»';
  end if;
end $$;

commit;
