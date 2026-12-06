-- Paso 160: todos los tipos iguales en todas las cuentas.
-- Por qué tu cuenta tenía cosas que otras no (ej. «Versión mínima» en el hábito, «Curso en EV@» en el ramo):
-- cuando el agente cambiaba un tipo de todos (con guardar_tipo), se creaba una COPIA solo para tu cuenta, y desde ahí
-- tu cuenta usaba esa copia y las demás la plantilla. Cada arreglo nuevo tenía que acordarse de las dos.
-- Este SQL:
--   1. Pasa tus cosas (y las de cualquier cuenta) de la copia a la plantilla de todos, del mismo tipo.
--   2. Borra esas copias. Los tipos que una cuenta inventó (que no existen como plantilla) se quedan.
--   3. Revisa que no quede ninguna copia.
-- Ningún dato se pierde: lo que guardaste en una propiedad que solo tenía tu copia (ej. el número de curso de EV@)
-- queda guardado en el nodo; solo deja de mostrarse. Desde el paso 160 el agente ya no crea copias de los tipos de todos.
-- (Se puede pegar las veces que quieras.)

begin;

-- 1. Los nodos que usan una copia pasan a la plantilla de su tipo.
update public.nodos n
set tipo_id = p.id
from public.tipos c
join public.tipos p on p.clave = c.clave and p.owner_id is null
where n.tipo_id = c.id and c.owner_id is not null;

-- 2. Las copias, ya sin nodos, se borran.
delete from public.tipos c
where c.owner_id is not null
  and exists (select 1 from public.tipos p where p.clave = c.clave and p.owner_id is null);

-- 3. Revisión: ninguna copia de un tipo de todos.
do $$
begin
  if exists (select 1 from public.tipos c join public.tipos p on p.clave = c.clave and p.owner_id is null where c.owner_id is not null) then
    raise exception 'Quedan copias de tipos de todos';
  end if;
end $$;

commit;
