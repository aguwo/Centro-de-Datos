# Seguridad

Si encuentras una falla de seguridad (por ejemplo, una forma de ver o cambiar datos de otra cuenta), **no abras un issue público**. Avísale en privado al dueño del repositorio desde la pestaña **Security → Report a vulnerability** de GitHub.

Cuenta qué encontraste, cómo repetirlo y qué se podría hacer con eso. No pruebes con datos de otras personas.

## Lo que está pensado así

- La llave de Supabase que está en `docs/config.js` es la **publicable**: está hecha para ir en la web. Lo que protege los datos es la seguridad por fila de la base (cada cuenta ve y toca solo lo suyo), y eso se prueba en `tests/probar_bd.sh`.
- Las llaves secretas (la de administrador de Supabase, la de la API de Claude y las del servidor) nunca van en este repo.
- Un bloque programado corre en una caja (`docs/js/caja.js`): un iframe de otro origen, sin red, con el código en un hilo sin página. La CSP `frame-src 'none'` de `docs/index.html` es parte de esa caja: no se quita. Se prueba con `npm run test:caja`.
- Lo que la caja no garantiza: los navegadores no dejan ponerle tope de memoria a un bloque, así que uno malicioso puede botar la pestaña (al volver no se abre solo: pregunta). También puede dar tirones cortos con dibujos pesados, y gastar batería mientras está a la vista. Nada de eso le deja ver ni sacar datos.
