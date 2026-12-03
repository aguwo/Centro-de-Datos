-- Paso 134: el orden que eliges arrastrando vive en nodos.orden (la columna del paso 130), no en props.orden.
-- Hasta ahora solo las áreas lo tenían (se arrastran en Productividad). Ahora cualquier cosa se puede ordenar
-- dentro de su carpeta en Archivos, y una columna se ordena e indexa mejor que un dato suelto en props.
alter table public.nodos disable trigger nodos_actualizado_en; -- reordenar no es editar
update public.nodos set orden = (props->>'orden')::double precision, props = props - 'orden'
where props ? 'orden' and jsonb_typeof(props->'orden') = 'number';
alter table public.nodos enable trigger nodos_actualizado_en;
