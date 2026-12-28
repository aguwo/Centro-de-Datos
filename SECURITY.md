# Seguridad

Si encuentras una falla de seguridad (por ejemplo, una forma de ver o cambiar datos de otra cuenta), **no abras un issue público**. Avísale en privado al dueño del repositorio desde la pestaña **Security → Report a vulnerability** de GitHub.

Cuenta qué encontraste, cómo repetirlo y qué se podría hacer con eso. No pruebes con datos de otras personas.

## Lo que está pensado así

- La llave de Supabase que está en `docs/config.js` es la **publicable**: está hecha para ir en la web. Lo que protege los datos es la seguridad por fila de la base (cada cuenta ve y toca solo lo suyo), y eso se prueba en `tests/probar_bd.sh`.
- Las llaves secretas (la de administrador de Supabase, la de la API de Claude y las del servidor) nunca van en este repo.
- Un bloque programado corre en una caja (`docs/js/caja.js`): un iframe de otro origen, sin red, con el código en un hilo sin página. La CSP `frame-src 'none'` de `docs/index.html` es parte de esa caja: no se quita. Se prueba con `npm run test:caja`.
- Lo visual del bloque está abierto (paso 318), la pared no: su código sigue en un hilo sin página ni red, y la CSP suma solo `img-src blob:`, imágenes que ya están adentro. Una dirección en `url()`, `src` o `href` se borra salvo `#algo` y `archivo:nombre`, que es un archivo guardado en el bloque. Cerrado a propósito: `@import`, `@font-face`, `<use>` (se multiplica solo), `<animate>` y `<feImage>` (cambian o piden direcciones), `<foreignObject>`, WebGL (congela el teléfono), cursor con imagen (se dibuja fuera del bloque) y `touch-action` (atrapa el dedo).
- Las imágenes y letras (`bloque_archivos`, SQL 0052) se reconocen por su contenido en la base, en el MCP y otra vez al abrirlas; no se acepta SVG. Las ve quien ve el bloque, y a quien se le comparte, solo las que nombra el código que puede ver.
- Lo que un bloque pide pasa por una lista cerrada (`docs/js/manifiesto.js`) y lo hace la web con la sesión de quien lo abrió (`bloques-servicios.js`). No hay borrar. No escribe en proyectos compartidos ni en lo de otros, y lo que escribe no lleva direcciones ni HTML: la web abre sola algunas (ej. `props.foto`) y por ahí saldrían datos.
- Internet: solo GET a las direcciones fijas del manifiesto, todas juntas al abrir y cada 15 minutos, pida lo que pida el bloque. Nunca se deja que el bloque elija cuál ni cuándo.
- Propios y ajenos (paso 358): un bloque tuyo escribe y recibe internet sin preguntar (se enciende o se apaga); uno que te comparten necesita que lo aceptes.
- Campos y enlaces (paso 358): hay campos para escribir, sin `password` ni `file` ni formularios. Un enlace `https` se abre fuera de la caja y solo con un toque de verdad; en un bloque ajeno se muestra antes la dirección. Riesgo aceptado: un enlace puede llevar en la dirección datos que el bloque lee o que escribiste en él, y en un bloque tuyo no se muestra antes. Lo mismo con las direcciones del manifiesto de un bloque tuyo: las escribe la IA que lo crea, podría poner datos ahí y esa consulta sale sola, sin un toque.
- Menú de una cosa: en un bloque propio o fijo, el clic derecho sobre algo marcado con `data-cosa` abre el menú de la web para esa cosa. El bloque solo nombra lo que ya leyó, con su nombre corto (no ve ids), y cada acción la sigue haciendo la persona en el menú. En un bloque ajeno no: podría mostrar un nombre y abrir otra cosa. Las ventanas fijas que ya son bloques pueden escribir solo lo que declaran (ej. «Activar»), con las reglas de cualquier bloque.
- Los permisos y el apagado general se guardan con funciones que rechazan a una IA conectada (`pide_una_ia()`, SQL 0051). Se prueba con `npm run test:bloques` (sin tocar la base de verdad).
- Lo que la caja no garantiza: los navegadores no dejan ponerle tope de memoria a un bloque, así que uno malicioso puede botar la pestaña (al volver no se abre solo: pregunta). También puede dar tirones cortos con dibujos pesados, y gastar batería mientras está a la vista. Nada de eso le deja ver ni sacar datos.
