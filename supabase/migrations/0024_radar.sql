-- Paso 135: el radar de Martita. Cada tema que quieres vigilar (fondos en Concepción, novedades de Claude...)
-- es un nodo «radar». Lo que encuentra queda como nota «Hallazgo» dentro de ese radar, para conversarla contigo.
--
-- Agregar, cambiar o pausar un tema = crear o editar un nodo radar. El programa (radar-pc/) no sabe de ningún tema.
-- En el contenido del radar escribes para qué te sirve (tu contexto): con eso Martita explica cómo aplicarlo.

-- 1. El tipo «radar» (plantilla para todos). Es una caja de nivel 3: cabe dentro de un área (0) o un proyecto u
--    objetivo (2), y sus hallazgos van adentro de él.
insert into public.tipos (owner_id, clave, nombre, propiedades, conexiones, modulo, orden, color, nivel, subcaja, apariencia)
select null, 'radar', 'Radar',
  '[{"clave":"que_buscar","nombre":"Qué buscar","tipo":"texto"},
    {"clave":"lugar","nombre":"Dónde","tipo":"texto"},
    {"clave":"frecuencia","nombre":"Cada cuánto","tipo":"seleccion","opciones":["Diaria","Semanal","Mensual"]},
    {"clave":"activo","nombre":"Activo","tipo":"booleano"},
    {"clave":"ultima_busqueda","nombre":"Última búsqueda","tipo":"fecha"}]'::jsonb,
  '[{"relacion":"pertenece_a","hacia":["area","proyecto","objetivo"]}]'::jsonb,
  'General', 5, '#0e7490', 3, '{}'::jsonb, '{"icono":"lupa"}'::jsonb
where not exists (select 1 from public.tipos where clave = 'radar' and owner_id is null);

-- 2. La nota aprende lo justo para guardar un hallazgo (en la plantilla y en tu copia, si tienes una):
--    a) «Hallazgo» como opción de su Tipo,
update public.tipos
set propiedades = (
  select jsonb_agg(case when p->>'clave' = 'tipo' and not (p->'opciones') ? 'Hallazgo'
                        then jsonb_set(p, '{opciones}', (p->'opciones') || '"Hallazgo"') else p end)
  from jsonb_array_elements(propiedades) p)
where clave = 'nota' and propiedades @> '[{"clave":"tipo"}]'::jsonb;

--    b) «Conversada»: Martita la marca cuando ya te lo contó, para no repetirlo,
update public.tipos
set propiedades = propiedades || '[{"clave":"conversada","nombre":"Conversada","tipo":"booleano"}]'::jsonb
where clave = 'nota' and not propiedades @> '[{"clave":"conversada"}]'::jsonb;

--    c) y poder vivir dentro de un radar (pertenece_a también hacia «radar»).
update public.tipos
set conexiones = (
  select jsonb_agg(case when c->>'relacion' = 'pertenece_a' and not (c->'hacia') ? 'radar'
                        then jsonb_set(c, '{hacia}', (c->'hacia') || '"radar"') else c end)
  from jsonb_array_elements(conexiones) c)
where clave = 'nota' and conexiones @> '[{"relacion":"pertenece_a"}]'::jsonb;
