# Registro de cambios

Qué cambia en cada versión, en palabras simples. Cada paso es una versión: `v0.ETAPA.PASO`.

- **PARCHE** (v0.12.5 → v0.12.6): cada PR que se une a `main` es un paso y sube el PARCHE.
- **MENOR** (v0.12.6 → v0.13.0): cuando empieza una etapa nueva (un tema grande); el PARCHE vuelve a 0.
- **MAYOR** (v1.0.0): cuando la web se abra a más gente.

El número vive en `docs/js/version.js` (y en `VERSION` de `supabase/functions/mcp/servidor.ts`; una prueba revisa que sean iguales y que sea el primero de este archivo). Al unir el PR se pone la etiqueta git y su Release. El detalle de cada paso, con su PR y su SQL, está en [HISTORIAL.md](HISTORIAL.md). Se renumeró todo desde la v0.0.0 el 6-dic-2026 (paso 210): las versiones viejas v0.0.1 a v0.4.1 ya no existen.

## v0.13 · La app se arma con bloques

Pasos 242 a 430, desde el 8 de diciembre de 2026.

- La Fase 1: tus páginas se arman con bloques (listas, tablas, tableros, calendarios, números) que puedes hacer tú, Martita u otra IA, y los paquetes traen las suyas.

### v0.13.189 · 2 de enero de 2027 · Productividad, en bloques

- Las ventanas de Tareas y de Áreas y proyectos corren como bloques, y la galería suma la página «Productividad».

### v0.13.188 · 1 de enero de 2027 · Los archivos se ven como los nodos

- En Archivos, los archivos del servidor van en un grupo «Archivos» dentro de la carpeta, con la misma tarjeta, fila (Lista) y tabla (Detalles) que los nodos, menú de clic derecho y el orden y la búsqueda de la carpeta
- Las páginas ya no terminan con el bloque «Archivos»; su clic derecho suma «Ver en Archivos»

### v0.13.187 · 1 de enero de 2027 · Páginas Hoy en la galería

- La galería de páginas suma «Hoy» y «Hoy clásica», con las dos vistas de siempre.

### v0.13.186 · 1 de enero de 2027 · Más nutrientes en tus alimentos

- Al guardar un alimento de Open Food Facts quedan también sus azúcares, fibra, grasa saturada, sal, sodio y otros nutrientes por 100 g, los que el producto traiga. Un dato que falta no se guarda como cero.
- La ficha del alimento parte con calorías, macros y porción; la compra y los demás nutrientes están en «Otros datos» hasta que se usan.
- Los bloques pueden leer esos nutrientes, y la guía para tu IA dice sus nombres y unidades.
- SQL 0063: las propiedades nuevas del alimento.

### v0.13.185 · 1 de enero de 2027 · Plan de hoy, en bloque

- La ventana Plan de hoy corre como bloque programado, con la de antes de respaldo.
- La galería de bloques suma «Plan de hoy».

### v0.13.184 · 1 de enero de 2027 · Tu día, en bloque

- La ventana Tu día corre como bloque programado, con la de antes de respaldo.
- La galería de bloques suma «Tu día».

### v0.13.183 · 1 de enero de 2027 · Tareas de hoy, en bloque

- La ventana Tareas de hoy corre como bloque programado, con la ventana de antes de respaldo.
- La galería de bloques suma «Tareas de hoy».

### v0.13.182 · 1 de enero de 2027 · La web aparece completa y abre rápido tras una actualización

- La versión nueva se baja por detrás: la web abre al tiro con la que tienes y avisa cuando la nueva está lista.
- El saludo se queda hasta que los bloques de la pantalla están dibujados (tope 2,5 s).
- Salud y Finanzas se preparan en los ratos libres: al entrar ya están completos.

### v0.13.181 · 1 de enero de 2027 · Los bloques programados se ven en vidrio de fábrica

- Los bloques programados que no tienen un fondo elegido se ven en Vidrio, también en «Tus bloques».
- «Liso» se puede elegir en Apariencia y queda guardado. En Libreta todo sigue igual.

### v0.13.180 · 1 de enero de 2027 · Tus bloques ya pueden arrastrar tareas

- Un bloque propio puede dejar arrastrar una cosa con data-arrastra (ej. una tarea a «Tu día»); la guía para la IA lo explica.

### v0.13.179 · 1 de enero de 2027 · El tiempo, en bloque

- La ventana El tiempo de Hoy corre como bloque programado, con la ventana de antes de respaldo.
- La galería de bloques suma «El tiempo»; un bloque tuyo puede pedir el pronóstico que ya usa la web, sin salir a internet.

### v0.13.178 · 31 de diciembre de 2026 · Hábitos, Ejercicio y anillos de Salud hoy, en bloques

- Las ventanas Hábitos de hoy, Ejercicio y Anillos de Salud hoy corren como bloques programados, con la ventana de antes de respaldo.
- La galería de bloques suma «Hábitos por marcar», «Entreno de hoy» y «Anillos de salud».

### v0.13.177 · 31 de diciembre de 2026 · Dieta, Macros y Peso de Salud hoy, en bloques

- Las ventanas Dieta, Macros y Peso de Salud hoy corren como bloques programados, con la ventana de antes de respaldo.
- La galería de bloques suma «Dieta de hoy», «Macros de hoy» y «Medidor de peso».

### v0.13.176 · 31 de diciembre de 2026 · Las ventanas de Finanzas hoy, en bloques

- Gastos, Próximo cobro, Ahorro y Presupuesto por categoría de Finanzas hoy corren como bloques programados, con la ventana de antes de respaldo.
- La galería de bloques suma «Gastos de esta semana», «Próximo cobro» y «Meta de ahorro».

### v0.13.175 · 31 de diciembre de 2026 · El vidrio de los bloques, bien desde el primer instante

- Al cargar una página o cambiar de subpágina o de pestaña, los bloques de vidrio ya no muestran la foto nítida detrás para después saltar a desenfocada: el fundido va en cada bloque y no en lo que los envuelve.

### v0.13.174 · 31 de diciembre de 2026 · Esta semana en bloques y su página en la galería

- Las ventanas de Esta semana (lo importante, los días y las plantas con sed) corren como bloques programados, con la de antes de respaldo.
- La galería de páginas suma «Esta semana», con la barra para cambiar de semana dentro del bloque de los días.
- Los bloques tienen centro.semana(), y pueden cambiar la semana que se mira, abrir una cosa al lado y anotar un riego.
- Las tarjetas de una página se miden en el cuadro siguiente: ya no sale «Algo falló en la web» por eso.

### v0.13.173 · 31 de diciembre de 2026 · Las páginas, sin título ni botones arriba

- Las páginas ya no llevan arriba su ícono, su nombre ni los botones «Subpágina», tipo de página, «Editar página», «⋯» y «+ Nuevo aquí»
- Todo eso está en el menú de la página: clic derecho en lo vacío o, en el celular, el dedo apretado
- En una subpágina se queda «← Volver» con su camino

### v0.13.172 · 31 de diciembre de 2026 · El selector de subpáginas es un bloque más

- El selector de subpáginas es un bloque de la página: se elige, se mueve, se estira, se viste, se quita y se vuelve a poner como los demás.
- Al moverlo o estirarlo en una subpágina, las demás le hacen espacio.
- La galería de páginas muestra el selector en la vista previa y deja elegir si traerlo.
- El clic derecho en un bloque ofrece solo «Editar bloques» y entra a editar con ese bloque elegido; volver a la versión anterior o al original está ahora entre sus íconos.

### v0.13.171 · 31 de diciembre de 2026 · Salud: la dieta en bloques y la página Salud en la galería

- Calorías del día, Comidas del día, Equilibrio, Tendencia de la semana y Despensa son bloques programados, con el mismo aspecto y el mismo buscador de alimentos; la ventana de antes queda de respaldo.
- Los bloques de la Dieta comparten el día que miras y las metas.
- La galería de páginas suma Salud, con Ejercicio, Hábitos y Dieta.
- En la galería de páginas, las que tienen subpáginas lo dicen en su ficha y al abrirlas se ven separadas, cada una con sus bloques.

### v0.13.170 · 31 de diciembre de 2026 · Bloques libres: donde quieras y del tamaño que quieras

- En una página Normal los bloques van libres: se mueven a cualquier lugar, se estiran desde sus ocho bordes y se pueden encimar, con guías para alinear. Reemplaza la grilla; una página que no tocas sigue igual, y Fija y Lienzo no cambian.
- Lo que se hace con el bloque elegido sale en íconos sobre él: pedir un cambio, apariencia, duplicar, traer al frente, enviar atrás, propiedades y quitar. El menú «⋯» lleva los mismos íconos.
- Apariencia de cada bloque: nombre, color, fondo, borde y si muestra el título. Al editar, abajo: agregar un bloque, la lista de bloques, guías, deshacer y rehacer.
- El celular tiene su propio orden y alto, en una columna: lo que cambias ahí no toca el computador.

### v0.13.169 · 31 de diciembre de 2026 · El selector de subpáginas es un bloque, y las tuyas se portan como las demás

- El selector de pestañas y subpáginas (Finanzas, Salud y tus páginas) es un bloque programado: se ve y se mueve igual, y se cambia con clic derecho, «Pedir un cambio»
- Una subpágina tuya se porta como una pestaña: el fondo viaja a ella, el contenido entra de lado y se llega con el dedo y con las flechas
- Su tarjeta muestra un dato vivo (tareas por hacer, con su anillo, o cuántas cosas tiene) en vez del tipo de página
- Con varias subpáginas, las tarjetas se reparten en filas parejas en vez de apretarse
- En páginas y subpáginas ya no se dice de qué tipo son

### v0.13.168 · 31 de diciembre de 2026 · Salud: ejercicio y hábitos en bloques

- Rutina, Esta semana, Peso, Constancia, Hábitos de hoy, Cada hábito y Por día son bloques programados, con las mismas cifras y lo mismo que se puede hacer en ellos.
- Los siete quedan en la galería para ponerlos en cualquier página.

### v0.13.167 · 31 de diciembre de 2026 · Editar una subpágina cambia solo esa

- En una página con subpáginas propias como Finanzas, «Editar página» muestra y cambia solo la que estás mirando: antes juntaba los bloques de todas
- Al arrastrar, mover con las flechas o quitar, las demás subpáginas quedan igual, y un bloque nuevo va en la que estás mirando
- En Finanzas y Salud de la barra, «Volver a la de siempre» repone solo la pestaña abierta, y al editar o cancelar sigues en ella

### v0.13.166 · 31 de diciembre de 2026 · Subpáginas y tres tipos de página

- Cualquier página, tuya o fija, puede tener subpáginas: se crean con «+ Subpágina» o con clic derecho en la barra, y se pasa de una a otra con las tarjetas de arriba
- Las pestañas de Salud y Finanzas ahora son subpáginas: cada una tiene su dirección (atrás del navegador vuelve a la anterior) y su propio tipo
- Cada página y subpágina puede ser Fija (justa en la pantalla), Normal (como siempre) o Lienzo infinito (cada cosa donde quieras, con su lugar guardado)

### v0.13.165 · 31 de diciembre de 2026 · Finanzas: el ahorro en bloques y la página Finanzas en la galería

- En Finanzas, Tus cuentas, Apartar plata, Tu objetivo y Lo que entró y salió del ahorro son bloques programados, con las mismas cifras y las mismas acciones que antes. Si los bloques están apagados, vuelven las ventanas de siempre.
- La galería tiene la página «Finanzas», con sus tres partes: Gastos, Ahorro y Suscripciones. La Finanzas de siempre sigue igual.
- Una página puede tener partes: se ve una a la vez y se cambia con las tarjetas de arriba; al editarla se ven todas.
- Un bloque propio puede crear la cuenta que falta, apartar plata al ahorro, crear un objetivo en pesos y usar lo juntado. Lo compartido no puede.

### v0.13.164 · 31 de diciembre de 2026 · Finanzas: las ventanas de gastos son bloques

- En Finanzas, Gasto por semana, mes o año, Movimientos, ¿En qué gastas?, Presupuesto por categoría, Últimas semanas de gasto y ¿Son suscripciones? son bloques programados, con las mismas cifras y las mismas acciones que antes. Si los bloques están apagados, vuelven las ventanas de siempre.
- Los seis están en la galería y se pueden poner en cualquier página.
- Un bloque propio puede elegir el período, abrir el menú de un registro (editar, copiar, borrar), ponerle categoría a un gasto que no tiene y poner textos y botones junto a su nombre. Lo compartido no puede.

### v0.13.163 · 31 de diciembre de 2026 · Un solo menú para todo bloque

- Todo bloque de una página tiene el mismo menú (clic derecho, dedo apretado o «⋯»): Pedir un cambio, Mover y estirar, Volver a la versión anterior, Volver al original, Propiedades y Quitar, con «Deshacer».
- En la cuenta dueña, «Pedir un cambio» sirve también en los bloques que vienen con la web: al aprobar queda una copia tuya en el mismo lugar.
- Ya no están «+ Bloque», la galería de bloques sueltos ni los ajustes de cada bloque (los bloques de carpeta de antes solo se mueven o se quitan). Un bloque de otra persona, o uno tuyo que ya tenías, se pone en una página desde sus «Propiedades».

### v0.13.162 · 30 de diciembre de 2026 · Propiedades de los bloques con clic derecho

- Los bloques ya no dicen al pie qué leen ni si usan internet. Solo avisan cuando falta un permiso tuyo.
- Clic derecho (o el dedo apretado) en un bloque (en los de una página, también «⋯»): «Propiedades», con para qué sirve, qué lee, qué escribe, internet, estado y quién lo hizo. Ahí siguen sus permisos y su código.

### v0.13.161 · 30 de diciembre de 2026 · Los bloques de carpeta se ven como la carpeta

- Cabecera: la foto de portada de la carpeta, o su ícono
- Contenido: la misma tarjeta de cada categoría, con sus botones (marcar un hábito, «Regué»)
- La tabla se ordena tocando el título y se edita tocando el dato
- Las tarjetas de carpeta llevan ícono, portada y sus resúmenes

### v0.13.160 · 30 de diciembre de 2026 · Las páginas nuevas de carpeta parten con bloques programados

- Cuatro bloques nuevos para páginas de carpeta: Cabecera, Resumen, Contenido de la carpeta y Notas.
- Una carpeta que se convierte en página parte con ellos. Las páginas que ya tenías no cambian.

### v0.13.159 · 30 de diciembre de 2026 · La barra nueva, y agregar páginas arrastrando

- Barra única, igual al boceto aprobado: páginas y apartados en una sola lista, «Agregar página», y Archivos y Ajustes al pie. Arriba, el chat y, en la cuenta dueña, los planes. En el celular queda siempre a la vista, abajo y con nombres.
- Toda la barra se ordena arrastrando (con mouse o dedo), con clic derecho o con Alt + flechas. Los demás se apartan y abren el hueco. El orden de cada persona no cambia hasta que ordena algo.
- Galería «Agregar página»: la tarjeta se arrastra a la barra y se vuelve su ícono según la distancia. También se puede partir con una página en blanco. Una que ya tienes solo cambia de lugar.
- Se quitan de Ajustes los estilos de la barra y «Cómo se porta». Los botones se esconden ahí o con clic derecho.

### v0.13.158 · 30 de diciembre de 2026 · Galería de fotos en la web

- Página «Galería» (solo la cuenta dueña del servidor): tus fotos por fecha, álbum y persona, subir y bajar el original, y un botón «Imágenes» en la ficha de lo que está unido a fotos.

### v0.13.157 · 30 de diciembre de 2026 · Tus páginas se conectan con tu centro

- Cada página de la galería declara qué muestra, qué anota y dónde guarda lo nuevo, y dice qué cosas tuyas ya reconoce.
- Agregar una página que ya tenías trae la misma, con lo guardado y sus bloques: no se duplica. Se suman solo los bloques que elijas.
- Lo que creas desde una página va donde ya viven tus cosas de ese tipo; si no hay, en la carpeta de la página.
- Si a la página le falta algo para funcionar (por ejemplo, una cuenta), lo dice arriba con un botón para crearlo.
- Un bloque de la galería que no has cambiado recibe solo las mejoras de su original; uno que cambiaste conserva lo tuyo.

### v0.13.156 · 30 de diciembre de 2026 · Tus bloques corren directo en la web

- Los bloques propios y los que trae la web corren en la misma página, sin un iframe por bloque (docs/js/directo.js). Usan el mismo centro y se ven igual, sin reescribirlos.
- Los bloques que comparte otra persona y los bocetos sin aprobar siguen en la caja aislada.
- Un bloque que congela la página no se abre solo de nuevo, tampoco en otra pestaña: aparece un botón para volver a abrirlo.
- Los bloques propios ya no tienen el tope de 30 lecturas por minuto.

### v0.13.155 · 30 de diciembre de 2026 · «Te toca» ya no se llena de PR sin comprobar

- Cuando GitHub no contesta o la web recién cargó, los PR que ya estaban unidos no vuelven a salir como «sin comprobar».

### v0.13.154 · 30 de diciembre de 2026 · Martita muestra tus fotos en el chat

- Las fotos de la galería que Martita muestra salen como miniaturas bajo su respuesta y se abren grandes al tocarlas (`datos.fotos`; las entrega el servidor por Tailscale con tu sesión).

### v0.13.153 · 30 de diciembre de 2026 · La web también revisa antes de guardar

- Al crear algo muy parecido a lo que ya existe, una línea ofrece abrirlo, sin frenar (formulario, creación rápida y bloques).
- «Anotar» parte con la última cuenta y categoría usadas. Un gasto lleva categoría; si no hay ninguna, se crea ahí mismo.
- Un bloque ya no puede anotar un gasto sin cuenta o categoría, ni un ingreso sin cuenta.
- Los avisos de las notas (parece un gasto o una tarea, mezcla temas, muy larga) salen también en la web.

### v0.13.152 · 30 de diciembre de 2026 · Gestor: lo que tocas se marca al instante

- Al abrir un plan o una sesión, y al cambiar de pestaña del plan, lo tocado se marca enseguida y el contenido se dibuja justo después, sin esperar a que todo esté listo.

### v0.13.151 · 30 de diciembre de 2026 · Las IA revisan antes de guardar

- Al crear desde una IA, si ya existe algo muy parecido no se duplica: lo muestra para actualizarlo, y se puede crear igual diciéndolo.
- Un gasto sin cuenta o categoría, o un ingreso sin cuenta, contesta con las opciones que hay en vez de guardarse incompleto.
- La IA recibe un aviso, sin frenar, si una nota nueva mezcla temas o parece un gasto o una tarea, y si una nota crece demasiado.

### v0.13.150 · 30 de diciembre de 2026 · Los planes vuelven a verse en el gestor

- En el gestor, «Te esperan» y «Listo para partir» muestran las dos primeras cosas y un botón «Ver más»: con muchas, la lista de planes quedaba varias pantallas más abajo.
- La lista de planes ya no falla cuando la conversación carga antes que tus datos, y si falla se vuelve a pedir al abrir el gestor.

### v0.13.149 · 30 de diciembre de 2026 · La revisión de la semana llega sola a «Te toca»

- Los domingos un programa calcula las mediciones, se dice si la mejora anterior sirvió y se propone una sola nueva, en una tarjeta de «Te toca» con «Hacerla», «Ahora no» y «Ver todo»; si falla, avisa y se reintenta

### v0.13.148 · 30 de diciembre de 2026 · Notas largas con resumen y lectura por partes

- Las notas largas pueden llevar un resumen de una o dos líneas, con quién y cuándo lo escribió, que se marca desactualizado si la nota cambia; sale al buscar desde las IA.
- Las IA pueden ver el índice de títulos de una nota larga, leer una sola sección y leer varias cosas en una llamada (SQL 0062).

### v0.13.147 · 30 de diciembre de 2026 · Reportar con clic derecho

- «Reportar esto» en el clic derecho (o dejando el dedo apretado) en casi cualquier parte de la web (sobre un enlace, una imagen, un campo o texto marcado sigue el menú del navegador): muestra la página, lo que tocaste, la versión, el aparato y la fecha antes de enviar. En Claves no está.
- En el gestor, tus reportes salen en «Listo para partir» con «Arreglar», que arma el encargo y espera tu «sí».

### v0.13.146 · 30 de diciembre de 2026 · Buscar por relevancia en el centro

- `buscar_nodos` pone primero lo que mejor calza: el título pesa más, una nota gigante no gana por mencionar de todo y no hacen falta tildes.
- Responde una línea por resultado, juntas por carpeta y con id corto; corta donde dejan de calzar y dice cuántos quedaron fuera, qué palabra falta y en qué se diferencian los muy parecidos.
- Los 3 primeros traen el trozo donde calza y su sección. `formato: "fichas"` da el objeto de antes.
- Buscar dentro de una carpeta grande ya no falla.

### v0.13.145 · 30 de diciembre de 2026 · Revisar un PR, en simple

- «Ver qué cambió» muestra primero qué cambia, para qué sirve y qué probar después de unirlo; el resto del texto y los archivos quedan plegados

### v0.13.144 · 29 de diciembre de 2026 · Bloques programados: cargados de entrada y con el alto de su contenido

- Los bloques programados se abren al cargar la web, de a uno y desde el más cercano, y quedan abiertos en pausa fuera de la vista (hasta 30 en el PC y 12 en el celular).
- Al editar la página siguen a la vista mientras se estiran y se mueven, sin recargarse.
- El alto de cada uno sale de su contenido; el tamaño elegido es el mínimo. Solo una lista más larga que diez filas de la grilla se desliza por dentro.

### v0.13.143 · 29 de diciembre de 2026 · Galería de páginas: por categorías, viéndola por dentro

- «Agregar página» en la barra abre «Páginas listas»; sigue en el clic derecho y en el buscador.
- Categorías, buscador y cada página vista por dentro, con tus datos y sobre tu foto.
- Al abrir una se ve grande y eliges qué bloques traer.
- «Mi plata» suma tus suscripciones activas, y la página que agregas llega con su ícono.
- En el celular, un bloque programado de ancho 2 o más va a todo el ancho (antes, dos por fila y se cortaban); el de ancho 1 sigue a la mitad.
- Su prueba de navegador es un grupo aparte (`tests/bloques/correr.sh <fotos> paginas`).

### v0.13.142 · 29 de diciembre de 2026 · Un bloque se cambia pidiéndoselo a la IA

- Se quita el panel «Editar bloque» (nombre, ancho y ajustes) y los `ajustes` del manifiesto: un bloque programado se cambia con clic derecho, «Pedir un cambio», y nada más. Nadie había alcanzado a guardar ajustes.
- «Pedir un cambio» sale también al hacer clic derecho sobre una cosa dentro del bloque.
- Se mantiene el arreglo del paso anterior: el primer cambio después de abrir un bloque ya se le avisa.

### v0.13.141 · 29 de diciembre de 2026 · Editar un bloque con clic derecho

- Clic derecho (o el dedo apretado, o «⋯») en un bloque programado → «Editar bloque…»: nombre, ajustes, ancho, pedir un cambio, volver al original y quitarlo, sin entrar a «Editar página».
- Un bloque puede traer sus propios ajustes (ej. cómo ordenar o cuántos mostrar). Se ven al tiro y quedan en esa página.
- También en las ventanas de Finanzas que ya son bloques: nombre y ajustes.
- Los bloques listos «Gastos del mes», «Lo que viene» y «Suscripciones activas» ya traen ajustes. Las copias que agregaste antes siguen como estaban.
- Un bloque recién abierto se entera también del primer cambio de tus datos.

### v0.13.140 · 29 de diciembre de 2026 · Galería de páginas listas

- Galería de páginas listas (Mi semana, Mi plata y Suscripciones): crea una carpeta nueva con copias propias de sus bloques y la deja en la barra
- Se abre con clic derecho (o dedo apretado) en una página, desde el menú de una página de la barra y desde el buscador

### v0.13.139 · 29 de diciembre de 2026 · Confirmar en la misma fila de «Te toca»

- Gestor: al tocar un botón de «Te toca» o «Listo para partir» ya no se salta al chat; la tarjeta con lo que va a pasar, con su «sí» y su «no», se abre en la misma fila.
- Las filas que ya esperaban tu «sí» tienen «Ver qué va a pasar». El «sí» manda lo mismo que desde el chat.

### v0.13.138 · 29 de diciembre de 2026 · Finanzas: «Lo que entró y salió» ya es un bloque

- En Finanzas, «Lo que entró y salió» corre como bloque programado y está en la galería; el período va dentro de la ventana y no junto al título.
- Los bloques pueden saber qué semana, mes o año miras, y los tuyos pueden abrir «Anotar».

### v0.13.137 · 29 de diciembre de 2026 · El gestor de planes, ordenado: cinco estados y «Listo para partir»

- A primera vista solo hay cinco estados: Te toca, Trabajando, Falló, Por hacer y Terminado; el nombre fino se lee al abrir.
- «Te toca» queda para lo que espera tu respuesta; comenzar o seguir un paso va aparte, en «Listo para partir», con otro color. El número del aviso cuenta solo lo primero.
- Letra más grande en todo el gestor y la lista de la izquierda se ensancha arrastrando o con las flechas; el ancho se recuerda.

### v0.13.136 · 29 de diciembre de 2026 · Botones de los planes: solo los que funcionan, y al instante

- La regla de qué botón se ofrece en un paso es un solo archivo (docs/js/cosas.js), idéntico al del cerebro de Martita, con una huella y una tabla de casos que corren en los dos lados: lo que la web ofrece, Martita lo acepta.
- Cada cosa que te toca tiene su «Ya lo hice», en el paso y en «Te toca», aunque quede además trabajo para Claude Code. Se guarda directo en la base, se puede deshacer y no vuelve a pedirse (campo «ya hizo» en el avance).
- Los botones cambian al tocarlos y el trabajo pesado va después de pintar (toques.js): un segundo toque no hace nada y, si falla, el mismo botón dice «Reintentar».
- «Comenzar» manda la tarea del paso y no solo su número; un mensaje que no salió se reenvía con el mismo id, sin repetirse.
- El gestor ya no recalcula todos los planes en cada redibujo ni se redibuja en cadena al preguntar por los PR unidos.

### v0.13.135 · 29 de diciembre de 2026 · El detalle de cada paso, de un vistazo

- Al abrir un paso de un plan se ve **Para terminar**: una línea por cosa (programar, unir, base de datos, publicar), con lo que pasa ahora o te toca resaltado. Lo que no hace falta ya no sale, y el PR va en su misma línea.
- «Sesiones» e «Intentos» decían lo mismo: ahora es una sola lista, con la última sesión a la vista, las anteriores plegadas y el motivo si alguna no pudo.
- «Se da por terminado cuando…» sale solo si el plan pide algo que la lista no dice.

### v0.13.134 · 29 de diciembre de 2026 · La base para unir la galería de fotos con el centro

- SQL 0060: dos tablas para unir personas, lugares y temas de la galería con los nodos (sin un nodo por foto) y guardar lo que falta preguntar sobre las fotos.

### v0.13.133 · 29 de diciembre de 2026 · Finanzas: «Activas» ya es un bloque

- En Finanzas, «Activas» corre como bloque programado y está en la galería. «+ Suscripción» queda dentro de la ventana y no junto al título; las de un proyecto compartido no traen «Pausar».
- Tus bloques pueden abrir el formulario de la web, para editar una cosa o crear una nueva.

### v0.13.132 · 29 de diciembre de 2026 · Las sesiones llegan casi al instante

- Gestor: la base avisa por tiempo real que algo cambió en una sesión y la web lee solo lo nuevo de lo abierto; escondida más de un minuto deja de escuchar y al volver se pone al día
- estado-servidor: sube cada mensaje apenas se escribe (juntando un segundo) y escucha órdenes y pedidos de archivos en vez de preguntar cada 2 y 3 segundos; sin el SQL 0059 sigue como antes
- Con la pestaña escondida más de un minuto también se corta la señal del servidor cada 5 s, que era lo que más datos gastaba

### v0.13.131 · 28 de diciembre de 2026 · «Te toca» ya no pide lo que ya hiciste

- «Reiniciar» un servicio se quita solo si ya partió de nuevo, sin importar desde dónde lo reiniciaste.
- «Unir» solo se ofrece para los PR que GitHub dice que siguen abiertos; si no contesta, dice «sin comprobar».
- Lo que se hizo solo queda en «Terminados», con su hora.

### v0.13.130 · 28 de diciembre de 2026 · La web deja de sentirse pegada

- Cada cambio trae solo lo que cambió (cerca de 1 KB en vez de releer todas las notas) y redibuja solo las ventanas que lo usan; con la pestaña escondida no vuelve a leer tus cosas y se pone al día al volver.
- El gestor de planes ya no se congela cada pocos segundos: un aviso de bocetos hacía medir de nuevo todas las páginas, también las que tapaba. Lo que queda detrás del gestor se dibuja al cerrarlo, y cada clic calcula una sola vez cómo va cada plan.
- Se leen todas tus cosas aunque sean más de mil: antes la base entregaba solo las primeras mil y el resto no aparecía.

### v0.13.129 · 28 de diciembre de 2026 · «Te toca» espera a que le llegue el turno al paso

- Lo tuyo de un paso al que todavía no le llega el turno (comprar, decidir, una propuesta vencida) ya no sale como «Te toca» ni pinta el paso de amarillo; aparece cuando terminan los de antes

### v0.13.128 · 28 de diciembre de 2026 · Finanzas: «En un año» y «Pausadas» ya son bloques

- En Finanzas, «En un año» y «Pausadas» corren como bloques programados; se ven como antes (salvo que las pausadas de un proyecto compartido ya no traen «Activar»: se abren con su menú) y están en la galería.
- En tus bloques, el clic derecho o mantener el dedo sobre una cosa abre el menú de esa cosa.

### v0.13.127 · 28 de diciembre de 2026 · Ordenar los archivos de cada carpeta

- En el bloque «Archivos» de cada carpeta puedes **buscar por nombre**, **filtrar por tipo**, **mover** un archivo a otra carpeta (con «Deshacer»), abrir la **papelera** y recuperar lo borrado, y ver **cuánto espacio** llevas usado.

### v0.13.126 · 28 de diciembre de 2026 · Unir un PR ya no hace chocar a los demás

- Cada PR deja una nota en `cambios/`, sin número. Al unirlo, GitHub pone el paso, la versión, el CHANGELOG, el HISTORIAL y la novedad, y crea la etiqueta y el Release.
- La web muestra la versión nueva uno o dos minutos después de unir; puede avisar dos veces que hay una versión nueva.

### v0.13.125 · 28 de diciembre de 2026 · Mediciones de la web

- En Ajustes → Tu cuenta, «Ver las mediciones de la web» (solo el dueño del servidor): respuesta al clic, congelones, tiempo en abrir, demora en ver un mensaje de una sesión, toques y cambios de pantalla por pendiente, botones que fallan, errores, redibujos, encargos que salen bien a la primera y consultas y datos por hora.
- Cada meta dice si se cumple; lo que no, va primero. Compara con la versión anterior y dice «Faltan datos» si hay pocas muestras.
- «Probar el vidrio» compara unos segundos con y sin desenfoque.
- Se guardan solo números resumidos por día, versión y aparato, y se suben juntos cada 15 minutos como mucho. Necesita el SQL 0058; sin él, se ve lo de ese equipo.

### v0.13.123 · 28 de diciembre de 2026 · Buscar archivos desde el gestor de planes

- En el gestor de planes, **Ctrl K** (o «Buscar») también encuentra tus **archivos**, por su nombre y por lo que dicen, con su carpeta y la página. Al escribir **@** en el chat (de Martita o de una sesión) salen junto a las notas y tareas, y queda escrito cuál es y en qué página.

### v0.13.121 · 25 de diciembre de 2026 · Decisiones a un toque, reiniciar con un botón y «Marcar como hecho» solo en lo tuyo

- Lo que queda **por decidir** en un plan sale en «Te toca» con «Decidir», que entra al modo plan de ese plan. Cuando un paso espera un reinicio sale **«Reiniciar …»** (Martita pide tu «sí» si hace falta). «Marcar como hecho» aparece solo en lo que tienes que hacer tú; si falta trabajo, el paso dice qué falta y se puede seguir. Falta reiniciar martita.service en el servidor.

### v0.13.120 · 25 de diciembre de 2026 · Partir solo el paso siguiente y reintentar cuando se renueve el cupo

- Un plan puede dejar **el paso siguiente programado**: «Partir solo al terminar el paso N» muestra el encargo entero, espera tu «sí» y parte solo cuando el anterior queda terminado. Y el botón «Reintentar a las HH:MM» ya no está apagado: tocarlo lo reintenta solo cuando se renueve el cupo. Los dos se pueden cancelar. Falta reiniciar martita.service en el servidor.

### v0.13.119 · 25 de diciembre de 2026 · Finanzas empieza a pasar a bloques

- «Suscripciones este mes» corre como bloque programado, en el mismo lugar y viéndose igual. Solo lee tus suscripciones y tus gastos.
- Está en la galería como «Suscripciones este mes»: la copia se puede cambiar con «Pedir un cambio».
- Las demás ventanas de Finanzas siguen fijas: a la caja le falta poder abrir el menú de una cosa, los formularios de la web y el período elegido.

### v0.13.118 · 25 de diciembre de 2026 · Cupo de Claude y avisos al celular

- En Planes y sesiones, al pie de la lista: cuánto llevas del cupo de 5 horas, cuándo se renueva y cuántas sesiones trabajan. Si la semana va en 80 % o más, también se dice.
- En cada sesión, sobre el cuadro para escribir: qué tan llena está la conversación.
- «Avisarme en este aparato»: aviso cuando una sesión te pregunta, termina o falla. Necesita el SQL `0057_avisos_celular.sql` y reiniciar `estado-servidor`.
- Los números salen de los encargos: se actualizan mientras trabaja alguno.

### v0.13.117 · 25 de diciembre de 2026 · Campos y enlaces en tus bloques

- Los bloques que programe tu IA ya pueden tener casillas para escribir y enlaces. Y los tuyos ya no te piden permisos: solo los enciendes o los apagas.
- En un bloque que te compartieron, antes de abrir un enlace se ve adónde lleva, y sigue pidiendo permiso como antes. Sin SQL.

### v0.13.116 · 25 de diciembre de 2026 · Archivos para las demás cuentas

- La web queda lista para que las demás cuentas guarden archivos en sus carpetas, cada una solo lo suyo (5 GB). Por ahora no ven nada distinto: aparece cuando el servidor tenga su dirección de internet.
- Antes de la primera subida, a esas cuentas se les avisa que sus archivos no tienen respaldo.

### v0.13.114 · 25 de diciembre de 2026 · Las tarjetas ya no se salen del chat

- En Planes y sesiones, un encargo con título largo se salía del chat y aparecía una barra para moverse de lado. Ahora el título se corta con «…», y el modelo, el estado y la flecha quedan siempre a la vista.
- «Mensajes nuevos» es sólido: ya no se mezcla con el texto de atrás. Sin SQL.

### v0.13.113 · 25 de diciembre de 2026 · Buscar dentro de los archivos

- El buscador (barra espaciadora) también encuentra tus archivos, por su nombre y por lo que dicen adentro: PDF, Word, textos, fotos con texto y PDF escaneados. Dice en qué carpeta y página está, y al elegirlo se abre ahí. Solo en equipos que llegan al servidor (Tailscale).
- Dos herramientas nuevas para Martita y las IA conectadas: `buscar_archivos` y `leer_archivo`, que trae solo las páginas que se piden. `ver_nodo` dice qué archivos tiene una carpeta.
- Lo que dicen los archivos se queda en el servidor de la casa; en Supabase va solo la ficha (nombre, carpeta, tipo, tamaño y fecha). Con el servidor apagado, las IA buscan solo por nombre, y lo dicen.
- SQL 0056, antes o después de unir. Para que las IA lean por dentro falta abrir la entrada del servidor (Tailscale Funnel).

### v0.13.112 · 25 de diciembre de 2026 · Lo que te toca, cada cosa con su botón

- «Te toca», en Planes y sesiones: unir, reintentar, comenzar, marcar hecho o copiar el comando de lo que se hace a mano. Ningún botón salta tu «sí».
- Las sesiones «Sin señal» se pueden comprobar y retomar (el servidor no duplica una que sigue viva), y las propuestas que vencieron, pedir de nuevo. Sin SQL.

### v0.13.110 · 25 de diciembre de 2026 · Los archivos, como en el boceto

- El bloque «Archivos» de cada carpeta se ve como el boceto aprobado: tarjetas con el color de cada tipo, o una lista como la de Windows, y un botón «Cuadrícula / Lista» para cambiar. Va justo debajo de las notas y tareas.
- Al elegir un archivo, sus propiedades salen en la columna de la derecha (en el celular, abajo). También en modo oscuro. Sin SQL.

### v0.13.109 · 25 de diciembre de 2026 · «Trabajando» solo cuando de verdad está corriendo

- Un encargo de Claude Code dice «Trabajando» solo si el servidor confirmó hace segundos que su proceso está vivo. Si calla: «Sin señal, último dato a las HH:MM».
- Uno que se corta queda como «Cortado», se puede reintentar y no cuenta como en curso. Nada se relanza solo. Sin SQL.

### v0.13.105 · 24 de diciembre de 2026 · Comentar y ver qué cambió

- «Ver qué cambió» en un paso con PR: qué cambia, las pruebas, las fotos de antes y después y las líneas; tocar una línea la comenta en el cuadro de su sesión.
- En el documento de un plan, «Comentar» en cada decisión. Sin SQL.

### v0.13.104 · 24 de diciembre de 2026 · Archivos en cada carpeta

- Cada carpeta (en Archivos y en su página) tiene un bloque «Archivos» con lo que subiste a ella: botón, arrastrar o pegar; si se corta, la subida sigue donde quedó.
- PDF y Word (como copia en PDF), imágenes, video y audio se ven sin salir de la web. Al elegir uno salen sus datos, con Abrir, Descargar, Renombrar y Borrar (30 días en la papelera).
- Se ve como íconos o como lista, y cada carpeta recuerda cuál elegiste.
- Los archivos viven en el servidor de la casa: se abren con Tailscale, y si no se llega, la web lo dice.
- Para ver Word hace falta actualizar el servicio de archivos del servidor.

### v0.13.102 · 24 de diciembre de 2026 · Galería de bloques listos

- En cualquier página, con clic derecho (o dedo apretado) está «Elegir de la galería», y también desde «Crear bloque»: gastos del mes, lo que entra y sale, tareas de la semana, rachas de hábitos y lo que viene.
- Cada uno se ve con tus datos antes de agregarlo, sin poder escribir. Lo que queda es una copia tuya: se le pueden pedir cambios y el original no cambia. Sin SQL.

### v0.13.101 · 24 de diciembre de 2026 · Pedir un cambio en cada bloque

- Cada bloque programado tuyo tiene «Pedir un cambio» (clic derecho, dedo apretado o «⋯»). Se dice qué cambiar, igual que al crear.
- En la cuenta dueña, Martita muestra el cambio como boceto: el bloque sigue igual hasta aprobarlo, aprobar guarda una versión nueva del mismo bloque y descartar no lo toca.
- Las demás cuentas reciben el pedido para su IA, con el bloque ya indicado. Sin SQL.

### v0.13.99 · 24 de diciembre de 2026 · Archivos y @ en el gestor de planes

- Puedes subir, arrastrar o pegar archivos e imágenes al escribirle a una sesión, o dejarlos en la pestaña **Archivos** del plan para todas sus sesiones. Si la sesión está trabajando, un mensaje con archivos queda en cola.
- Con **@** se mencionan notas y tareas (también al hablarle a Martita).
- En Archivos aparece también lo que cada sesión deje para mostrarte. Hace falta el SQL 0055, `estado-servidor` reiniciado y lo del repo Servidor instalado.

### v0.13.98 · 24 de diciembre de 2026 · Escribirle a una sesión, en una sola línea

- El cuadro para escribirle a una sesión es ahora la misma barra del chat con Martita: una línea que crece y un solo botón, que envía si escribiste algo y detiene si está vacío y la sesión trabaja.
- Mientras la sesión trabaja, lo que escribes es una pregunta al margen (no la desvía); si está quieta, es un mensaje para seguir. Para corregirla, primero se detiene. Sin «Lo lee al terminar / ahora» ni «Seguir en una copia». Sin SQL.

### v0.13.95 · 24 de diciembre de 2026 · Escribirles a tus sesiones desde la web

- En el gestor de planes se les puede escribir a las sesiones: responder sus preguntas, dejar un mensaje en cola o mandarlo ahora, detenerlas, preguntar al margen y seguir en una copia.
- Solo a encargos ya aprobados y solo tú desde la web (no una IA conectada). Hace falta el SQL 0054, `estado-servidor` reiniciado y lo del repo Servidor instalado.

### v0.13.94 · 24 de diciembre de 2026 · El gestor de planes se entiende de un vistazo

- Ahora el paso que está trabajando se ve de un vistazo, cada estado tiene un solo nombre y un dibujo, lo que te espera va arriba con «Reintentar» y «Descartar», y puedes agrandar o achicar el chat. «Foco» se llama «Por decidir». Sin SQL.

### v0.13.93 · 24 de diciembre de 2026 · Las conversaciones de tus sesiones, para leerlas y buscar en ellas

- El gestor de planes muestra la **conversación** de cada sesión: lo que le pediste, lo que respondió y, resumido en una línea que se abre, lo que hizo.
- En el computador puedes poner **dos sesiones lado a lado**.
- Ctrl K también busca **dentro de las conversaciones** y te lleva al mensaje.
- El servidor tapa claves y contraseñas antes de guardar. Necesita pegar la migración **0053** y actualizar `estado-servidor`.

### v0.13.92 · 24 de diciembre de 2026 · El gestor de planes, más simple

- El gestor queda en una sola vista: planes y sesiones a la izquierda, el plan al medio y el chat (o la sesión que abras) a la derecha. Se fueron las pestañas «Sesión» y «Bandeja» y la barra de arriba. «Salir» y el estado de Martita están ahora en las cabeceras de cada panel (en el celular, «Salir» va abajo). Lo que te toca se ve en el estado de cada plan y sesión, y arriba de cada plan. Más parecido al boceto en colores, márgenes y botones. Sin SQL.

### v0.13.91 · 24 de diciembre de 2026 · Crear un bloque, más simple

- El cuadro para pedir un bloque es una sola caja: escribes, eliges tu IA ahí mismo y un botón la abre con el pedido. Los ejemplos se van cuando escribes lo tuyo, y la ayuda ocupa una línea.

### v0.13.90 · 24 de diciembre de 2026 · El gestor de planes, como el boceto

- El plan, los lados, la sesión y la bandeja toman la disposición y los textos del boceto: pasos en una sola lista con «Te toca» arriba, buscador y «+» en los lados, pestañas de sesiones y subagentes en «Sesión», el chat de Martita al centro si el paso no tiene sesión, y «Lanzar una sesión», «Cambiar algo antes» y «Pedir un cambio», que solo le piden a Martita la propuesta: nada parte sin tu «sí». Sin SQL.

### v0.13.89 · 24 de diciembre de 2026 · Abre tu IA con el pedido del bloque listo

- Al crear un bloque (si no usas Martita), botones para abrir tu IA: Claude, ChatGPT o Gemini. El pedido queda copiado; en Claude y ChatGPT sale además escrito, y en Gemini hay que pegarlo. La idea es que lo revises antes de enviarlo, aunque alguna IA podría mandarlo apenas abre.

### v0.13.88 · 24 de diciembre de 2026 · Editar los pasos y planes sin sesiones

- «Editar pasos»: cambiar el texto, subir, sumar y quitar, con «Deshacer». Lo que apunta a un número de paso lo sigue.
- Planes sin sesiones: «Nuevo plan» → «Escribo los pasos yo», y cada paso tiene «Marcar como hecho».
- Cada paso dice a cuál espera y, si se intentó más de una vez o no pudo, sus intentos con su modelo.

### v0.13.87 · 24 de diciembre de 2026 · Solo los bloques; lo demás, con clic derecho

- En las páginas se ven solo los bloques: ya no están el título «Tus bloques», el botón «Editar bloques» ni el hueco «Crear bloque». Clic derecho en un bloque (o el dedo apretado) para editarlo, y en lo vacío de la página para crear uno nuevo. Sirve también dentro del dibujo del bloque.

### v0.13.86 · 24 de diciembre de 2026 · Gestor de planes y sesiones a pantalla completa

- La ventana del plan es un gestor a pantalla completa con tres formas: Mesa (planes y sesiones, plan con «Te toca» primero y el chat, que se puede esconder), Sesión (pasos, sesión al centro y detalle del paso) y Bandeja (lo que te toca de todos los planes, lo que trabaja y lo que terminó hoy). Ctrl K busca planes, pasos y sesiones; tocar un encargo abre su plan en el paso y, si está suelto, se asigna a uno. Las conversaciones de cada sesión todavía no se ven aquí: está el encargo, el resultado, los subagentes y «Abrir en Claude». Sin SQL.

### v0.13.85 · 23 de diciembre de 2026 · Reintentar en todas partes lo que no se pudo

- «Reintentar» sale en el chat, en la pestaña Encargos, en «Pasos» y en la lista de planes para lo que Claude Code no pudo hacer, también si el reintento volvió a fallar o si lo aprobado ni alcanzó a partir (esto último, con el cambio en el servidor y en Martita). Sin cupo, el botón dice desde cuándo; si ya no se puede reenviar, dice por qué.

### v0.13.84 · 23 de diciembre de 2026 · Cada encargo prueba solo lo que toca

- En cada encargo se corren solo las pruebas relacionadas con lo que se tocó; la batería completa la corre GitHub en el PR (salvo la de la caja y la de bloques, que siguen en la sesión). Pantallas, solo en cambios visuales. Los cambios delicados se revisan completos.

### v0.13.83 · 23 de diciembre de 2026 · Las pruebas corren solas en cada PR

- GitHub Actions volvió (la cuenta estaba bloqueada por cobro): las pruebas corren solas en cada PR y en cada cambio a main, con su insignia en el README.
- El agente se publica solo otra vez al unir. La CLI de Supabase queda con versión fija: la última pedía confirmación y no publicaba nada.

### v0.13.82 · 23 de diciembre de 2026 · Pídele un bloque a Martita y apruébalo en su lugar

- «Crear bloque», en la cuenta dueña del servidor, le manda el pedido a Martita desde la misma página (las demás siguen con «Copiar pedido», igual que antes).
- El boceto aparece donde va a quedar: es el bloque de verdad, con datos reales, pero no puede escribir ni queda guardado hasta apretar «Aprobar».
- Se le piden cambios con palabras o señalando una parte; cambia solo lo distinto, sin dibujarse entero de nuevo.
- Si una versión falla al abrirse, vuelve la anterior y Martita la arregla (una vez sola; después lo decides tú).

### v0.13.81 · 23 de diciembre de 2026 · La lista de planes, de un vistazo

- Primero los planes que te esperan, después los que están en marcha, y al final los terminados, más discretos.
- Cada plan dice solo lo que importa ahora: lo que falta de ti o el paso en que va. Se quitó la fecha y la frase con la cuenta de pasos.
- Una barra con un tramo por paso muestra cuáles están hechos, cuál va a medias y cuál te espera, aunque se terminen en desorden.
- Se toca la fila entera para abrir el plan, y la lista usa todo el ancho de la ventana.

### v0.13.80 · 23 de diciembre de 2026 · Los pasos de un plan son tareas

- Al aprobar un plan, cada paso pasa a ser una tarea de su proyecto (si ya existía, se usa esa, sin moverla). La nota del plan solo dice cuáles son y en qué orden; el texto, el hito, el PR y el encargo van en la tarea.
- El sistema marca la tarea Hecha cuando se cumple su hito. Si la marcas tú, el plan te cree; si la reabres, no se vuelve a cerrar sola.
- En el proyecto, las tareas de un plan salen plegadas bajo él, con cuántas van hechas.
- Los planes que siguen siendo texto se ven igual que antes: se convierten cuando esta versión está publicada y Martita tiene su parte instalada.

### v0.13.78 · 23 de diciembre de 2026 · Unir un PR sin salir de la web

- Botón «Unir el PR #N» en el paso de un plan que espera un PR y en el aviso del encargo que lo dejó. El toque no une: Martita contesta con una tarjeta que dice qué cambia, si pasaron las pruebas (según Claude Code, porque GitHub no las corre) y qué queda después, y se une con tu «sí».
- También se le puede pedir por el chat («une el 325») o hablando; por voz se confirma con «únelo», un «sí» no basta. Por Instagram no se une.
- Se une solo la versión que mostró la tarjeta: si el PR cambió, choca o ya no está abierto, no se une y dice por qué. La base de datos y el conector van aparte, y la tarjeta avisa si hacen falta.
- Al unirse, el plan se pone al día en el momento.

### v0.13.77 · 23 de diciembre de 2026 · Cada paso con su hito, y un botón para comenzar

- Cada paso de un plan muestra su hito: lo que tiene que pasar para darlo por terminado (un PR unido y publicado, la base de datos aplicada, un servicio reiniciado, una nota o tarea, o tu confirmación). El cerebro lo comprueba y marca el paso solo, también lo que se hizo antes de este registro.
- Los planes «En espera» traen un botón para comenzar el paso que sigue. Martita contesta con la tarjeta del encargo (qué va a hacer y con qué modelo) y no parte sin tu «sí». El mismo paso no se puede mandar dos veces.
- Un paso que va en dos encargos ya no se da por terminado con el primer PR: queda en espera y se puede seguir.

### v0.13.76 · 23 de diciembre de 2026 · Los bloques pueden usar todo lo visual

- Un bloque programado ya puede tener sombras, desenfoques, filtros, degradados, máscaras, transformaciones y animaciones.
- También imágenes y letras propias, guardadas en el bloque y nunca traídas de otro sitio. Se suben en el bloque: «⋯», «Permisos y código», «Imágenes y letras». Las fotos se achican y pierden el lugar y la fecha escondidos.
- Y dibujo libre, para lo que no se puede armar con cajas.
- Al tocar algo cambia solo esa parte: lo demás sigue como estaba y las animaciones no empiezan de nuevo.
- Fuera de la vista todo se detiene, y se respeta «reducir movimiento» del teléfono.
- La protección es la misma: el bloque no ve tu sesión ni tus claves, no manda nada afuera y dibuja solo en su espacio. Los bloques de antes siguen iguales.

### v0.13.74 · 23 de diciembre de 2026 · El plan en tres vistas, y la lista dice cómo va cada uno

- La ventana del plan queda con tres vistas: **Documento**, **Foco** y **Pasos**. Se quitan Tablero y Árbol; un plan que recordaba una de ellas abre en Documento.
- En la lista de planes, en vez de «Aprobado» o «Cerrado», cada plan dice cómo va: **En preparación**, **En espera**, **Ejecutando**, **Te toca** o **Terminado**.
- Cada plan muestra cuántos pasos van hechos, el paso actual y lo primero que falta de ti («y 2 más» si hay otras cosas). Un paso que falló deja el plan en «Te toca», con la razón a la vista.

### v0.13.73 · 23 de diciembre de 2026 · El modelo de cada encargo, a la vista

- La tarjeta de un encargo a Claude Code dice si trabaja con **Sonnet** o con **Opus**: antes de tu «sí», mientras corre y al terminar. Los encargos de antes no lo tienen anotado y siguen igual.

### v0.13.72 · 23 de diciembre de 2026 · Ningún paso de un plan queda en «No se sabe»

- Cuando un encargo de un plan termina, su paso siempre dice cómo quedó: terminado, qué falta o que no pudo. «No se sabe» ya no existe.
- Si lo que falta se puede comprobar (unir el PR, reiniciar un servicio), se cierra solo. Si solo lo sabes tú, aparece en «Te toca» con el botón «Ya está listo».
- Si GitHub no contesta, el requisito dice «Sin comprobar» y vale lo anotado en la nota.

### v0.13.71 · 23 de diciembre de 2026 · Un solo diseño en la vista «Pasos» del plan

- La vista «Pasos» se ve igual mientras planeas y cuando el plan ya está aprobado. Antes eran dos diseños.
- Mientras se planea, todos los pasos dicen «Por hacer», sin contador ni «Te toca». Si retomas un plan que ya partió, se sigue viendo lo hecho.
- «Pasos» dice solo qué se hace y cómo va: las ideas y sus motivos quedan en «Documento».

### v0.13.69 · 23 de diciembre de 2026 · Crear bloque, desde cada página

- Al final de cada página donde cabe un bloque programado (Hoy, Finanzas y las demás fijas, y tus carpetas en la barra) hay un botón «Crear bloque». Se abre ahí mismo un cuadro para escribir qué quieres ver o hacer.
- «Copiar pedido» deja el texto listo para pegarlo en tu IA. La página va incluida: no hay que nombrarla.
- Lo escrito se conserva si cierras el cuadro o vas a otra página. Las ventanas de cada página siguen midiendo lo mismo.
- No está en Ajustes, Claves, Archivos ni el Mapa, donde un bloque no puede vivir (paso 307).

### v0.13.68 · 23 de diciembre de 2026 · Arreglos del avance de los planes

- El avance de un plan ve los cambios de base de datos (viven en `supabase/migrations/`).
- Un encargo que hizo varios pasos sale en todos.
- Un PR abierto de un trabajo a medias no cuenta como «Programado» ni pide unirlo.
- «Reintentar» también en la tarjeta de la sesión, y el encabezado dice «Aprobado» cuando hay avance.

### v0.13.67 · 23 de diciembre de 2026 · El avance de tus planes, en la vista Pasos

- En un plan aprobado, la vista «Pasos» muestra el avance: cuántos pasos van terminados, lo que te toca (unir un cambio, decir «sí», reintentar o pedir que se publique), una barra para saltar a cada paso, qué se está haciendo ahora y, en cada paso, qué falta para terminarlo, sus sesiones de Claude Code y lo decidido.
- Un paso está terminado cuando está programado, unido y publicado. Si está unido y publicado en la web se lee de GitHub (repo público, sin llaves); lo que no se puede saber dice «No se sabe» y no cuenta.
- El PR de cada paso, y si falta la base de datos o publicar para tu IA, se anotan en la sección «## Avance» de la nota del plan. Sirve también para los encargos de antes.
- El plan y el paso de cada encargo los pone el cerebro de Martita (rama `avance-del-plan` de `martita/cerebro`, por instalar).

### v0.13.66 · 22 de diciembre de 2026 · Encargos: abrir la sesión, sub sesiones y reintentar

- Cada encargo a Claude Code tiene «Abrir en Claude»: lleva a su sesión en claude.ai (o la app), con tu cuenta. Sale en el chat y en la pestaña Encargos.
- «Sub sesiones» muestra los subagentes que abrió Claude Code en esa sesión: su tarea, cuál es, a qué hora partió y si trabaja, terminó o quedó a medias. Mientras corre, cambia sola.
- Si un encargo no se pudo, dice el motivo; si fue por tu cupo de Claude, a qué hora se renueva. «Reintentar» lo manda de nuevo en la misma sesión, para que siga donde quedó. Tu toque es el «sí», y cada fallo se reintenta una vez.
- Sin SQL. Antes de unir hay que instalar `encargo.py` y actualizar y reiniciar a Martita.

### v0.13.65 · 22 de diciembre de 2026 · Bloques programados en cualquier página, también en Hoy

- Un bloque programado ya puede ir en las páginas fijas de la web (Hoy, Esta semana, Productividad, Proyectos, Universidad, Salud, Finanzas, Wiki, Historial y Servidor), sin convertir antes una carpeta en página. Queda al final, en «Tus bloques», y lo de siempre no cambia ni se achica.
- «Editar bloques» los mueve, los agranda o los quita; «Ponerlo en», en la ventana del bloque, lo lleva a otra página. Tu IA lo pone directo: «ponlo en Hoy».
- No van en Ajustes ni en Claves (ahí se dan permisos y se escribe tu contraseña maestra), ni en Archivos y el Mapa, que ocupan toda la pantalla.
- `crear_bloque` y `cambiar_bloque` aceptan `pagina`, además de `dentro`. Sin SQL; hay que publicar `mcp`.

### v0.13.64 · 22 de diciembre de 2026 · Bloques que programa tu IA

- Le pides un bloque a tu IA (la que conectaste) y aparece encendido en la página que digas. Dice qué datos y qué sitios usa, con un botón para apagarlo.
- Internet y la primera vez que escribe esperan tu sí. Puede recibir datos solo de las direcciones que aceptaste, no mandar nada, y archivar, nunca borrar.
- «+ Bloque» suma «Programado», para poner en otra página uno que ya existe. Ahí quedó el gráfico de hábitos, y «Bloque de prueba» salió de la barra.
- Un bloque se puede compartir en un proyecto: cada persona lo acepta con sus propios permisos, y sigue con la versión que aceptó hasta aceptar la nueva.
- Los bloques que quitas de una página, programados o no, se recuperan en «⋯», «Bloques quitados».
- La cuenta dueña puede apagar un bloque, o todos, para todas las cuentas (Ajustes, Bloques programados).
- Hay que pegar el SQL 0051 y publicar el agente (`mcp`). Sin eso, la web sigue igual y no hay bloques nuevos.

### v0.13.63 · 22 de diciembre de 2026 · Una caja cerrada para los bloques programados

- El código de un bloque programado corre en una caja cerrada: no ve tu sesión, tus claves ni la página, no sale a internet y no puede cambiar nada. Cada dato se lo pide a la web, y la web decide si se lo entrega.
- Si el código de un bloque falla o se queda pegado, se cierra solo, lo dice y el resto de la web sigue. Corre solo mientras lo estás viendo.
- «Bloque de prueba» en la barra (solo la cuenta dueña del servidor): cuántas veces marcaste cada hábito, por semana. Toca un hábito para ver solo ese.
- Para probar que nada se escapa: `npm run test:caja` (Chromium, Firefox y WebKit).

### v0.13.62 · 22 de diciembre de 2026 · Se ve si puedes interrumpir a Martita hablando

- Mientras Martita habla, el panel de voz dice «Háblale encima para interrumpirla», o «Toca «Cortar»» si el navegador no quita el eco. Si no dice nada, tienes abierta una versión vieja: recarga la página.
- Martita también lo sabe, así que si le preguntas por qué no se calla, te dice la razón de verdad.

### v0.13.61 · 22 de diciembre de 2026 · El plan destaca solo lo último

- En la ventana del plan, lo destacado es solo lo que cambió con la última respuesta: si Martita contesta sin tocar el plan, se apaga.

### v0.13.60 · 22 de diciembre de 2026 · Todos tus planes, en la pestaña Plan

- Con un plan en curso, la pestaña «Plan» lo muestra completo. Sin uno, muestra todos los anteriores, del más nuevo al más antiguo, con su fecha y si quedó aprobado o cerrado; al tocar uno se abre en la última vista que usaste.
- La pestaña ya no se esconde un día después de cerrar el último plan.

### v0.13.59 · 22 de diciembre de 2026 · Cada plan se abre como lo dejaste

- La ventana del plan abre en documento la primera vez. Cada plan recuerda la última vista que usaste en él, sin cambiar la de los demás; se guarda en el navegador, no en la nota.

### v0.13.58 · 22 de diciembre de 2026 · A Martita se la puede interrumpir hablando

- En la voz en vivo puedes hablarle encima a Martita: se calla y te escucha, sin perder lo que dijiste. Un «ajá» no la corta, y un «sí» mientras lee un encargo no lo aprueba.
- Solo funciona si el navegador quita el eco del parlante; si no, sigue como antes, con el botón «Cortar».

### v0.13.56 · 22 de diciembre de 2026 · El plan con Martita, a la vista
- Con Martita en modo plan, la pestaña «Plan» del chat muestra el plan en vivo, en cinco vistas: documento, tablero, árbol de ideas, línea de pasos y foco.
- En el computador ocupa toda la pantalla con el chat al costado; en el celular se abre con «Ver plan». Lo que cambia se destaca.

### v0.13.55 · 22 de diciembre de 2026 · Se ve cuando Martita está en modo plan

- Si le dices «modo plan» a Martita, por escrito o por voz, piensa contigo una idea a fondo con un modelo más potente (Opus). Mientras dura, arriba del chat dice «Modo plan», y se apaga solo al mandar el encargo o al decirle «salgamos del modo plan».

### v0.13.54 · 22 de diciembre de 2026 · Tus notas, con negritas, títulos y listas

- Las **notas** de la ficha se leen con formato: títulos, negritas, cursivas, listas, casillas, enlaces, citas y tablas. Antes se veían los «##» y los asteriscos.
- Al tocarlas se escriben, con una barra arriba (negrita, cursiva, título, listas, casillas y enlace). También Ctrl+B, Ctrl+I y Ctrl+K, y Enter sigue la lista.
- Las casillas se marcan sin entrar a escribir. Las notas se guardan como siempre, en texto: Martita las lee igual. Sin SQL.

### v0.13.53 · 22 de diciembre de 2026 · La ficha se lee como un documento

- La **ficha** de cualquier cosa se lee como una página: al centro su nombre, sus notas y sus conexiones; al costado, sus propiedades. Antes el mapa ocupaba más de la mitad, aunque estuviera vacío. En el celular va todo en una columna.
- Las propiedades se ven como texto y se vuelven campo al tocarlas. Las vacías se juntan en una línea que se abre.
- Lo que se calcula solo (nota, asistencia, % hecho) sale en cifras grandes bajo el nombre.
- Las conexiones son una lista, cada una con su «⋯»; el mapa sigue ahí, en «Ver mapa». Los datos de creación y el historial quedan plegados. Sin SQL.

### v0.13.52 · 22 de diciembre de 2026 · El Mapa vuelve a dibujarse, y «Deshacer» ya no borra de más

- Mapa: si algo tuyo estaba conectado con una tarea o un evento que le toca a **otra persona** en un proyecto compartido, el Mapa quedaba vacío. Ahora se dibuja, sin esas flechas; y si la caja de algo no está en tu mapa, queda en la de más arriba (#300).
- Páginas: al tocar una vista de fábrica sale «Deshacer». Si antes de tocarlo cambiabas algo más, borraba también ese segundo cambio. Ahora la vista queda como está y te lo dice (#234). Sin SQL.

### v0.13.51 · 22 de diciembre de 2026 · A Claude Code le llega solo el encargo

- Martita: con un encargo ya no se manda lo último que conversaron ni las notas que ella miró. A Claude Code le llega solo el encargo, con su título, y la tarjeta deja de mostrar «Contexto que también recibe» (también en los de antes).
- Las notas bajo cada respuesta siguen igual. Sin SQL. El cambio de fondo está en el cerebro y en `encargo.py`.

### v0.13.50 · 22 de diciembre de 2026 · Las notas que consultó Martita, a la vista y ordenadas

- Martita: las notas que consultó salen bajo su respuesta en **píldoras**, con el ícono y el color de su categoría. Se ven hasta tres, y «+N» abre la lista completa, ordenada en **Guardó**, **Leyó** y **Encontró al buscar**. Antes eran pestañitas grises, todas iguales.

### v0.13.49 · 22 de diciembre de 2026 · Lo que Martita consultó, con enlace, bajo cada respuesta

- Martita: bajo cada respuesta, **hablada o escrita**, salen las notas que consultó. Son enlaces: tócala y se abre su ficha, o ábrela en otra pestaña. Las que abrió o cambió van a la vista; las que solo encontró al buscar, en «N más».
- La tarjeta de un encargo muestra también el **contexto** que recibe Claude Code: lo último que conversaron y las notas que ella miró.

### v0.13.48 · 22 de diciembre de 2026 · Encargos y comandos en tarjetas, y la voz y el chat por fin iguales

- Martita: cada **encargo a Claude Code** y cada **comando** se ve en una tarjeta con título («Servidor - modificación de…»), sesión, resumen y estado, y el detalle plegado. Nada de código suelto. La tarjeta de un encargo es una sola y va cambiando: espera tu «sí», en curso, terminado.
- **Voz y chat, lo mismo**: lo que hablas aparece al tiro en el chat, con la misma forma que lo escrito. El panel de voz deja de repetirlo: queda con el estado, los controles y la cuenta para tu «sí».
- Un comando que espera tu «sí» se ve siempre entero. Los botones dicen a qué pregunta contestan, así un aviso de otro encargo que terminó no se queda con tu «sí» (pueden correr hasta cinco a la vez).
- Nuevos: `tarjetas.js`, `tarjetas-datos.js`. Sin SQL. El título, el resumen y los encargos largos necesitan el cerebro (rama `tarjetas-y-simultaneos`) andando; con el de antes, la tarjeta sale con lo que haya.

### v0.13.47 · 22 de diciembre de 2026 · Encargos y avisos a un lado del chat, y los archivos que usó Martita

- Martita: **Encargos** y **Avisos** pasan a pestañas a un lado de su cajón, con su número. Al tocarlas se abre su panel al lado (en el teléfono, encima del chat) y al tocarlas de nuevo se pliega.
- Bajo cada respuesta, una pestañita por archivo que usó: las notas abren su ficha (con el ícono de color si las cambió) y los archivos del servidor copian su ruta. Vale para las respuestas nuevas.
- Nuevos: `lados.js`, `archivos-usados.js`. Sin SQL. Las pestañitas necesitan el cambio del cerebro (ya en su `main`) andando.

### v0.13.46 · 22 de diciembre de 2026 · Se acabó el error «JWT expired»

- Si la base responde «JWT expired» (el permiso de una hora venció: reloj del aparato atrasado o pestaña que despertó), la web renueva la sesión y repite la consulta una sola vez, también al guardar. Si no se puede, dice «Tu sesión venció. Entra de nuevo con Google» o que revises tu internet.
- Nuevo: `sesion-vencida.js`. Sin SQL.

### v0.13.45 · 22 de diciembre de 2026 · Tus encargos a Claude Code, a la vista

- Martita: en su cajón, plegado bajo los avisos, **Encargos**: el que espera tu «sí», el que está en curso y los últimos terminados, cada uno con su sesión (`área.tema`, como `web.encargos`), lo que se pidió, su estado y el resultado.
- Se arma con los mensajes que ya guarda el buzón (`encargos.js`, `encargos-datos.js`): sin SQL. Los encargos de antes salen con su resultado, pero sin lo que se pidió. Necesita el cambio del cerebro (rama `encargos-en-la-web`) andando.

### v0.13.44 · 22 de diciembre de 2026 · Háblale a Martita en vivo desde la web

- Martita: botón de micrófono en su chat para hablar en vivo (estados, subtítulos, silenciar, cortar) y tarjeta del encargo que espera tu «sí». Se conecta por `wss` dentro de Tailscale y entra con tu sesión.
- Nuevos: `voz-micro.js`, `voz-vivo.js`, `voz-panel.js`. Necesita el cambio del cerebro (rama `voz-web`) desplegado.

### v0.13.43 · 21 de diciembre de 2026 · Claves cifradas: tu bóveda de contraseñas dentro del Centro

- Nuevo apartado **Claves**: guardas tus claves con nombre, para qué sirven y cuándo vencen, y las ves o copias cuando las necesitas. El valor se **cifra en tu navegador** con una contraseña maestra que solo tú sabes: el Centro, el historial, los respaldos y cualquier IA solo ven texto cifrado.
- Al crearla te da un **código de recuperación** (se muestra una vez). Se bloquea sola a los 5 minutos y al cerrar la pestaña; al copiar una clave, el portapapeles se limpia a los 30 segundos. Si pierdes la contraseña y el código, no hay forma de recuperarlas.
- Si pegas una clave en una nota, el aviso ahora también ofrece «Guardar en Claves». Las que vencen en 14 días o menos avisan igual que antes.
- Con SQL (`0050`, tablas `boveda` y `boveda_claves`, solo del dueño): se aplica cuando se una el PR. Hasta entonces el apartado dice que aún no está lista.

### v0.13.42 · 21 de diciembre de 2026 · Apartado de claves: sin el valor, con aviso al pegar una y al vencer

- Las claves y contraseñas tienen su apartado, pero **sin el valor**: la ficha (tipo «clave») dice para qué es, dónde vive (Bitwarden o el servicio que la usa), quién la usa, cuándo vence y cuándo se cambió. El valor nunca entra al Centro: lo leen todas las IA, queda en el historial y en los respaldos.
- Si pegas algo que parece una clave en una nota, un título o cualquier cuadro de texto, la web te avisa y te ofrece «Quitar».
- Si una clave vence en 14 días o menos (o ya venció), aparece en los avisos de Martita.
- Tu IA por el conector no guarda nada que parezca una clave: no guarda nada y te dice por qué, sin repetir el valor. El conector (`mcp`) se publica aparte, cuando lo pidas.
- Sin SQL.

### v0.13.41 · 16 de diciembre de 2026 · Datos de cada cosa

- Cada ficha tiene una sección **Datos**: creado (cuándo y por quién), por dónde llegó, última edición (cuándo y por quién), cuántas veces cambió, última vez que se abrió, largo y conexiones. Lo de antes del historial dice «sin dato».
- En la **Tabla** se pueden sumar como columnas (**Ajustar → «De cada cosa»**), ordenar y filtrar por ellas. Son de solo lectura.
- Por el conector, una IA ve lo mismo en `ver_nodo` y `buscar_nodos`, y **qué cambió** ubica lo archivado en su carpeta (antes decía «ya no existe»). Necesita publicar `mcp`.

### v0.13.40 · 15 de diciembre de 2026 · Deshacer en grupo

- Al deshacer un cambio del **Historial**, la misma ventana ofrece deshacer en grupo: **toda la conversación** (lo que una IA hizo en una conversación, o una vuelta del bibliotecario), **toda esta acción** (por ejemplo, borrar algo junto con sus conexiones) o, si la IA no mandó conversación, **toda la sesión de trabajo** (lo que hizo ese mismo quién sin pausas de más de 30 minutos).
- Antes muestra la lista de lo que se va a deshacer («12 cambios en 5 cosas») y pide confirmar. Lo que ya se había deshecho no se repite.
- Si alguien cambió después alguna de esas cosas, avisa con la lista y deja elegir: **deshacer solo el resto** (sin pisar lo de los demás) o deshacer igual.
- Cada cambio dice en qué conversación se hizo. Sin SQL: usa la misma RPC `deshacer` (hasta 2000 cambios de una vez).

### v0.13.39 · 15 de diciembre de 2026 · Historial de cambios en la web

- Apartado nuevo **Historial**: todo lo que cambió en el centro, agrupado por día (Hoy, Ayer, fecha), con quién lo hizo (esta sesión, la web, la IA por el conector, el sistema u otra persona de un proyecto compartido), el verbo, la cosa y qué cambió («estado: Por hacer → Hecho»).
- Filtros por quién, desde, hasta y categoría; «Cargar más» de a 100.
- «Deshacer» en cada cambio (RPC `deshacer`): pregunta antes y, si alguien cambió esa cosa después, muestra la lista y deja «Deshacer igual».
- «Ponerle nombre» a quien hizo un cambio (tabla `historial_nombres`), para ver «Claude del celular» en vez de un código.
- La ficha de cada cosa tiene su sección «Historial» con los últimos 10 cambios y «Ver todo».
- La web manda el encabezado `x-centro-canal: web`, para que el historial sepa desde dónde vino cada cambio.

### v0.13.38 · 15 de diciembre de 2026 · Historial en el conector MCP

- Las IA conectadas al Centro (Martita, Claude) tienen dos herramientas nuevas: `ver_historial` (qué cambió en una cosa o en unos días: cuándo, quién, por dónde, en qué conversación, y el antes y el después) y `que_cambio` (un resumen corto de lo que cambió un día, por quién y por tema, para el brief de la mañana).
- Al leer o buscar algo, cada cosa dice cuándo y quién la editó por última vez, y cuántas veces se ha cambiado. Al abrir algo se anota la última vez que se abrió (no cuenta como cambio).
- Las herramientas que escriben aceptan un dato opcional, la conversación, que queda en el historial: así después se podrá deshacer todo lo de una conversación.
- Lo que hace Martita por el conector ya no queda «sin canal»: sale como «mcp».
- Hay que publicar el agente a mano (`supabase functions deploy mcp`), solo con el sí de Agustín y después de unir el PR.

### v0.13.37 · 15 de diciembre de 2026 · Historial de cambios: la base anota sola cada cambio (SQL 0049)

- Empieza el historial de cambios (Etapa C · Memoria del Centro): la base anota sola cada vez que se crea, cambia, archiva, conecta o borra algo (nodos, conexiones, registros y páginas), venga de la web, de Martita o de otra IA.
- Guarda quién (la sesión o el cliente que lo hizo; se les pondrá nombre en la web), por dónde, en qué conversación si se sabe, y el antes y el después solo de lo que cambió. Antes de guardar tapa lo que parezca clave, token o contraseña.
- Cada nodo suma datos propios que se llenan solos: quién y por dónde se creó, quién lo editó por última vez, cuántas veces se cambió, cuándo se archivó y cuándo se abrió por última vez (abrir no cuenta como cambio).
- Ya se puede deshacer desde la base (uno o un grupo, avisando si alguien lo cambió después); lo de más de 6 meses se archiva, no se borra, y «olvidar» sí borra.
- Todavía no se ve: la vista Historial, el deshacer en la web y las herramientas del MCP llegan en los pasos 280 a 283.
- **SQL 0049**: se aplica solo cuando Agustín lo pida, después de unir el PR.

### v0.13.36 · 14 de diciembre de 2026 · Sin lo del portal y EV@

- Se saca de la página del ramo el bloque «Material de EV@» (ya no se llenaba desde el paso 142).
- Se saca el candado de «Viene del portal de la U» en notas y campos, y su estilo (ya no se bloqueaba nada desde el paso 163).
- Los textos de la revisión de la noche, los avisos de datos viejos y el MCP ya no nombran EV@ ni el portal; el MCP ya no bloquea cambiar una nota por venir del portal.
- Queda en la base, sin usarse, la propiedad «Curso en EV@» del Ramo y los datos viejos `material`, `eva` y `portal` (se esconden igual). Un conector más limpio, para todo, viene después.
- `mcp`: cambia la función; necesita deploy a mano. Sin SQL.

### v0.13.35 · 14 de diciembre de 2026 · Páginas con lo que tenía la Universidad: asistencia, lista por cuándo y «¿y si me saco…?»

- Cierra la Etapa B: la página de un ramo hecha con bloques ya tiene lo que tenía la Universidad de siempre. Todo es general, nada es solo de la Universidad.
- Forma nueva «Marcas»: tus sí y no de una cosa (la asistencia de un ramo, un hábito) con el porcentaje, la barra del mínimo, un cuadrito por registro y los botones de hoy (Fui / Falté; tocar el mismo otra vez lo borra).
- Lista: «Agrupar por cuándo toca» (Atrasado, Hoy, Mañana, Esta semana, Más adelante, Sin fecha), desde el «⋯» del bloque.
- Tabla: resaltar las filas que cumplen una condición (una nota bajo 4) y «¿Y si en … me saco…?» para probar un valor sin guardarlo.
- Cualquier bloque: botón «+ Nuevo aquí» (desde su «⋯»).
- El ramo de fábrica los usa. La comparación antes y después con datos de ejemplo da lo mismo: nota, lo que necesitas, asistencia y tareas pendientes.
- Falta, a propósito: el material de EV@ (es un dato solo de los ramos; queda en la Universidad de siempre) y el selector para elegir qué resaltar tocando (hoy lo trae la vista de fábrica del ramo).
- `mcp`: la forma «marcas» entra a la lista de la receta; necesita deploy a mano de la función `mcp`.

### v0.13.31 · 11 de diciembre de 2026 · La Wiki muestra la pirámide

- El mapa de la Wiki se ve como una pirámide: cada nivel es un tramo, más ancho hacia la base. Las conexiones son flechas rectas.

### v0.13.30 · 11 de diciembre de 2026 · La Wiki: cómo funciona todo, en un apartado

- Apartado nuevo **Wiki** en la barra. Sale solo si tienes en Archivos una carpeta llamada «Wiki» con notas.
- Índice con buscador y la página abierta al lado; «Editar» abre la nota.
- Si una página trae dos tablas (Pieza · Nivel · Dónde · En corto, y De · A · Por dónde · Qué viaja), arriba sale un mapa: toca una pieza para ver con quién habla y su ficha (la sección con su nombre).

### v0.13.29 · 10 de diciembre de 2026 · Botones para aprobar lo que Martita propone

- Cuando Martita quiere correr un comando en el servidor o hacerle un encargo a Claude Code, bajo su pregunta salen los botones para decirle que sí o que no (antes solo salían para borrar).
- La segunda confirmación de una instalación se sigue escribiendo a mano.

### v0.13.28 · 10 de diciembre de 2026 · Martita por Instagram

- Instagram queda como otra puerta de Martita: una función nueva (`instagram`) recibe los mensajes de su cuenta, comprueba la firma de Meta, acepta solo los del dueño del servidor y los deja en el buzón.
- Hay que aplicar el SQL `0048` y publicar la función para activarlo; sin eso no cambia nada.

### v0.13.23 · 9 de diciembre de 2026 · Ajustar cualquier vista

- Cada bloque de una página tiene un «⋯» con **Ajustar la vista**, y también se llega con clic derecho. El panel es el mismo en todas las formas, con seis partes: Diseño, Propiedades, Mostrar solo, Ordenar, Agrupar y Abrir en.
- **Propiedades**: tarjetas, listas, «Por etapa» y calendario muestran las que elijas. En una tabla con varias categorías puedes sumar las de cada una.
- **Mostrar solo**: condiciones sobre cualquier propiedad (contiene, es, mayor que, desde una fecha…) y el período.
- **Ordenar** funciona en todas las formas que muestran cosa por cosa.
- Agrupar en otras formas que la tabla, y elegir dónde se abre la ficha, llegan en el paso siguiente.

### v0.13.22 · 9 de diciembre de 2026 · Un solo menú para tus cosas

- El menú de una cosa es uno solo en toda la web (páginas, Archivos, la ficha, la barra lateral, tus listas) y siempre en el mismo orden: Abrir · Marcar como hecha y «Fecha ▸» · Cambiar el nombre, Mover a…, Conectar con…, Ícono y color…, Convertir en página · Copiar el nombre o el enlace · lo de esta vista · Archivar, al final, en rojo y con Deshacer.
- Se abre con clic derecho, dejando el dedo apretado, con Mayús+F10 o con el botón «⋯» de cada cosa.
- «Fecha ▸» ofrece Hoy, Mañana y Próxima semana, contados desde hoy (antes «Pasar al día siguiente» contaba desde la fecha que ya tenía).
- Nuevo: «Copiar el enlace», que abre esa cosa.
- Una sola palabra por acción: «Archivar» (antes también «Borrar», «Soltar» y «Eliminar»), «Abrir», «Marcar como hecha», «Cambiar categoría…», «Restaurar columnas». Un registro (un gasto, una comida) dice «Borrar para siempre…» y pregunta antes.

### v0.13.21 · 9 de diciembre de 2026 · Ajustar vistas, parte 1

- Cada vista (tabla y tarjetas) se ajusta sola: clic derecho en el título de una columna, en una celda o en una tarjeta (en el celular, dejar el dedo apretado; con teclado, la tecla de menú o Mayús+F10) da «Cambiar el nombre», «Esconder», «Mover a la izquierda/derecha» y «Más opciones…».
- «Más opciones…» abre el panel «Ajustar» en Propiedades: mostrar o esconder, cambiar el nombre y ordenar cada columna, y «Volver a las de siempre». Se guarda en la vista (`columnas: { orden, ocultas, nombres }`), junto al orden y los grupos; sin SQL.

### v0.13.19 · 9 de diciembre de 2026 · Propiedades de resumen en las categorías (nota, asistencia, próxima evaluación)

- Una categoría puede tener propiedades de resumen: se calculan al dibujar con lo que hay adentro (o conectado, o sus registros), no se escriben ni se guardan. Sirven para cualquier categoría: el ramo trae su nota (promedio ponderado, escala 1–7, meta 4; peso 0 es formativa y las notas que faltan no cuentan), su asistencia (contra la asistencia mínima de cada ramo) y su próxima evaluación; un proyecto puede mostrar el % de tareas hechas.
- Se ven en la ficha, las tarjetas, la tabla, la cabecera y los números. En la tabla, una columna de relación se guarda como propiedad con «Guardar como propiedad» (con «Deshacer»); las definiciones son de tu cuenta.
- SQL 0047: el Ramo trae «Profesor» y «Asistencia mínima (%)» como propiedades (y las lee del syllabus donde estén). Hay que pegarlo después de unir.

### v0.13.18 · 8 de diciembre de 2026 · Las páginas se ven como widgets, igual que la Universidad fija

- Páginas (Fase 1, B4b): solo el aspecto, para que una página se vea como la Universidad fija. Lo que muestra cada bloque (filtros, columnas, cálculos) no cambia.
- Sin el marco grande: los bloques flotan sobre el fondo y cada uno es una ventana (vidrio fuerte, borde con luz y sombra). El título de la página va grande, sobre la foto (en Libreta, en la serif); el título de cada bloque, como el de una ventana, y los filtros puestos, discretos.
- Las tarjetas de una página son como las de los ramos: banda de color arriba, ícono montado y nombre fuerte (en Archivos siguen siendo carpetas con pestaña). La «Cabecera» lleva la banda lisa a lo ancho con la insignia, y sus datos en baldosas. La tabla y las listas, como Evaluaciones: líneas entre filas e íconos en una insignia chica.

### v0.13.17 · 8 de diciembre de 2026 · Subpáginas y la ficha de un ramo en bloques

- Páginas (Fase 1, B4b): una carpeta que cuelga de una página se abre como página hija (`#pagina:<id>`), no en Archivos. Arriba lleva el camino desde la página y «← Volver»; el atrás del navegador también vuelve. En la barra lateral queda marcada la página de la que cuelga. Sirve para cualquier carpeta.
- Formas nuevas para la carpeta misma (origen «Esta carpeta», `solo: "esta"`): «Cabecera» (portada y datos, con «Editar datos») y «Notas» (su texto, con «Editar»).
- Filtro nuevo «el último» (`op: "ultimo"`): deja solo las cosas con el valor más alto de un campo (el último semestre). También en el MCP.
- Vistas de fábrica por categoría: un ramo trae su cabecera, evaluaciones (tabla por fecha, sin las que se repiten), tareas pendientes, syllabus y lo demás. Una carpeta con ramos adentro trae «Tus ramos» con «el último» semestre, lo que viene, las próximas evaluaciones, las tareas de cada ramo del último semestre y, debajo, sus otras secciones de siempre. Mientras editas la página, el camino de arriba queda apagado (salir botaría el borrador). La Universidad ya no está escrita aparte en el código de las páginas.
- Las notas largas se desplazan dentro de su bloque (las filas de la página tienen alto fijo).
- La función `mcp` se publica aparte (`supabase functions deploy mcp`). Sin SQL.

### v0.13.16 · 8 de diciembre de 2026 · Universidad con recetas

- Páginas (Fase 1, B4a): al convertir en página una carpeta con ramos del semestre (clic derecho en Universidad → «Convertir en página»), su vista de fábrica es la Universidad hecha de recetas: tus ramos, lo que viene (tabla por fecha), las próximas evaluaciones (calendario) y las tareas pendientes de cada ramo. La Universidad de antes no cambia.
- Recetas: período nuevo «De hoy en adelante» (`desde_hoy`), también en el MCP. Una sección puede quedarse con una sola categoría (`categoria`) y llevar título propio (`titulo`).
- Diferencias con la de antes: «Lo que viene» no trae las tareas atrasadas (están en las tareas de su ramo), no se corta en 8 y mira la carpeta (también lo de ramos de otros semestres que estén adentro).
- Límite conocido: si guardas la vista (al tocar un bloque o con «Listo»), queda con el semestre y los ramos de ese día; al cambiar de semestre, «Volver a la de fábrica» la arma de nuevo. Una carpeta que ya tenía su vista guardada de fábrica y tiene ramos del semestre suma estos bloques nuevos. «Usarla en todas las carpetas» copia también los bloques de cada ramo.
- La función `mcp` se publica aparte (`supabase functions deploy mcp`). Sin SQL.

### v0.13.15 · 8 de diciembre de 2026 · Las marcas de los alimentos, sin «xx:»

- Salud: al buscar un alimento, la marca ya no sale con el idioma del catálogo de Open Food Facts adelante («lider», no «xx:lider»). Vale también para los alimentos que agregues desde la búsqueda; los que ya tenías guardados no cambian.
- La función `alimentos` se publica aparte (`supabase functions deploy alimentos`). Sin SQL.

### v0.13.14 · 8 de diciembre de 2026 · De quién es cada tarea en un proyecto compartido

- Proyectos: en un proyecto compartido, cada tarjeta del tablero dice a quién le toca la tarea («tú» si eres tú). Se elige en su ficha, «Le toca a»; si no tiene a nadie, no dice nada.
- Sin SQL.

### v0.13.13 · 8 de diciembre de 2026 · Los reportes, como post-its rojos en tu escritorio

- Escritorio: la cuenta dueña ve los reportes sin resolver (errores e ideas) como post-its rojos. «Abrir reportes» lleva a Ajustes → Reportes, a los de todas las cuentas.
- Su lugar se guarda en preferencias (sin SQL).

### v0.13.12 · 8 de diciembre de 2026 · Elige cómo se ordenan tus tareas y proyectos

- Productividad: las tareas y los proyectos se ordenan por fecha (lo de siempre), alfabéticamente o a tu manera, arrastrando uno sobre otro. Las tareas siguen agrupadas en atrasadas, hoy, próximas y sin fecha; el orden vale dentro de cada grupo.
- Se guarda en tus preferencias (sin SQL).

### v0.13.11 · 8 de diciembre de 2026 · Plan de hoy, post-its, Open Food Facts y tablero: cuatro arreglos

- Plan de hoy: al marcar o desmarcar, las tarjetas se mueven dentro de su lista (antes se dibujaban por encima de todo).
- Post-its: uno nuevo se guarda una sola vez, y moverlo ya no pierde su lugar si la web se redibuja a medio camino.
- Open Food Facts: su buscador cambió el nombre de un campo y toda búsqueda fallaba. La función `alimentos` hay que publicarla aparte (`supabase functions deploy alimentos`).
- Tablero: con muchas tareas, en Firefox las tarjetas se aplastaban.

### v0.13.10 · 8 de diciembre de 2026 · Ordena las páginas de la barra como quieras

- Fase 1 · B3: las páginas de la barra se ordenan a mano. Arrastra una (en el celular, mantén el dedo un momento) y una línea muestra dónde cae; Esc la deja donde estaba. Con el teclado: Alt + flechas.
- Clic derecho (o dejar el dedo apretado) en una página: Ver en Archivos, Subir, Bajar, **Nombre, ícono y color…** y Quitar de la barra, con Deshacer (vuelve a su lugar). El color tiñe su ícono.
- Arrastra una carpeta de Archivos a la barra para volverla página, en el lugar donde la sueltes (solo con mouse).
- Una vista admite hasta 30 bloques y 64 KB: si te pasas no se guarda nada, avisa y sigues editando.
- Sin SQL y sin interruptor: el orden va en una fila nueva de `disposiciones` (`orden-paginas`). En otro aparato se ve al recargar.

### v0.13.9 · 8 de diciembre de 2026 · Editar página: bloques que se mueven y estiran como widgets

- Fase 1 · B2b: la página es una grilla de bloques que fluye, como los widgets del celular: 4 columnas en el PC y 2 en el celular, con el mismo orden.
- **Editar página** muestra las esquinas y los controles (afuera solo quedan los chips que elegiste). Arrastra un bloque para moverlo, o estíralo desde la esquina: ancho de 1 a 4 y alto de 1 a 3, con la medida a la vista. En el celular hay que mantener el dedo un momento antes de arrastrar. Con el teclado: flechas mueven, Mayús + flechas cambian el tamaño.
- **Listo** guarda; **Volver a como estaba** deshace todo lo que cambiaste mientras editabas.
- El botón de forma de cada bloque abre una galería con un dibujo y para qué sirve cada forma, separada en «Cada cosa» y «Un resumen» (en el celular sale desde abajo). **+ Bloque** muestra cómo quedará antes de agregarlo.
- Tabla, tablero y calendario miden al menos 2 × 2. «Fila» pasa a ser Tarjetas de alto 1. En el celular, ancho 1–2 es media pantalla y 3–4 la pantalla entera.
- Sale el editor de lista de «Editar vista» de las páginas (con sus pestañas y el chip «Ancho»): todo eso se hace ahora en el bloque. Sin SQL: el alto se guarda junto al ancho en `disposiciones`.

### v0.13.8 · 8 de diciembre de 2026 · Número, anillo, gráfico y columnas de relación en las páginas

- En las páginas, un bloque puede verse como **Número**, **Anillo de avance** o **Gráfico** (barras por columna, en el tiempo o dona). Con sus chips eliges qué cuenta y por dónde se reparte.
- Cada bloque ocupa 1 a 4 espacios de la página («Ancho»); número y anillo parten en 1, gráfico en 2 y el resto a todo el ancho. En el celular van enteros.
- En la **Tabla**, el «+» del final agrega columnas de relación (lo de adentro o lo conectado), con los nombres o un resumen: cuántas, % hecho, total, promedio, mínimo o máximo.
- Sin SQL. Las fórmulas sobre esos resúmenes y los bloques de registros quedan para después.

### v0.13.7 · 8 de diciembre de 2026 · Las vistas con bloques van en páginas

- Clic derecho en una carpeta → «Convertir en página»: queda en la barra lateral y ahí se arma con secciones, pestañas, chips, tabla y vista de fábrica. «Dejar de ser página» la saca de la barra.
- En Archivos quedan solo Íconos, Lista y Detalles. Salen «Editar vista», «De fábrica» y los bloques.
- Las vistas por carpeta o categoría que ya tenías no se borran: aparecen al convertir la carpeta en página. La vista guardada de «Todo» (la raíz) ya no se muestra, porque «Todo» no es una carpeta.
- Sin SQL: cada página es una fila `pagina:<id>` en `disposiciones`. Adelanta parte de B3; la tabla `paginas` queda para después.

### v0.13.6 · 8 de diciembre de 2026 · Pestañas y chips, y la tabla recuerda lo que eliges

- Fase 1 · B1c: en una carpeta armada por secciones, cada una tiene pestañas (Tarjetas, Fila, Lista, Tabla, Tablero, Calendario) y chips de filtro, período y cálculo. Se guarda al tocar.
- La Tabla guarda en tu cuenta el orden, los grupos y los totales que elegiste: siguen ahí al recargar o en otro equipo.
- «De fábrica», junto a Íconos, Lista y Detalles: arma la carpeta según lo que tiene adentro. Si tocas algo ahí, queda como la vista de esa carpeta (con «Deshacer»).
- Las vistas que ya tenías muestran lo mismo que antes. Si la vista es de toda una categoría, lo que elijas vale para todas sus carpetas.
- Sin SQL: todo va en `disposiciones`. `vista-carpeta.js` (sin DOM, con pruebas) revisa lo guardado y arma la vista de fábrica.

### v0.13.5 · 8 de diciembre de 2026 · La tabla ya abre sus opciones

- Arreglo: en la Tabla, las listas (Prioridad, Estado…) y el campo de fecha vuelven a responder al toque, y las opciones se abren con el primero.

### v0.13.4 · 8 de diciembre de 2026 · La vista tabla

- Fase 1 · B1b: la vista «Tabla» (en Archivos, «Editar vista»). Tocar el encabezado ordena o agrupa; abajo, totales por columna (suma, promedio, cuántos, %, días que faltan); cada celda se cambia ahí mismo, con «Deshacer».
- `tabla.js` (sin DOM, con pruebas) hace las cuentas y `vista-tabla.js` la dibuja. El orden, los grupos y los totales elegidos se recuerdan mientras navegas (guardarlos llega en B1c).
- `receta.js` y `mcp/receta.ts` aceptan «tabla» en las vistas por carpeta (la función `mcp` se publica a mano).
- Arreglo: «Deshacer» ya no desaparece al instante (cada recarga de datos borraba el aviso, también al archivar o mover).

### v0.13.3 · 8 de diciembre de 2026 · Los bloques ya se dibujan

- Fase 1 · B1a: un bloque ya se dibuja desde su receta (lista, tarjetas, fila, tablero y calendario). Las vistas por carpeta de siempre pasan por ahí y se ven igual.
- Las tarjetas y filas salieron de `archivos.js` a `piezas.js`; `bloque.js` (sin DOM) va de la receta a las cosas.
- Si una sección apunta a una carpeta que archivaste, ahora lo dice en su lugar (antes desaparecía).

### v0.13.2 · 8 de diciembre de 2026 · La consulta de un bloque: de la receta a los datos

- Por dentro: cada bloque sabe qué mostrar. Con su receta junta las cosas de una carpeta (solo lo de ese nivel o todo lo de adentro), de una categoría o de un período (hoy, esta semana, este mes, este año o unas fechas), y les aplica filtros como «prioridad es alta», «horas mayor que 2» o «etiquetas contiene examen». También sirve con tus registros: gastos, hábitos, asistencia.
- Cada cosa trae lo que tiene conectado, para que los bloques muestren las relaciones solas.
- Un evento que se repite aparece en el período si ocurre algún día de ese período.
- Usa solo lo que la web ya cargó, sin pedir nada nuevo a la base. Si un período pide registros más viejos de los que se cargan, avisa en vez de mostrar menos sin decir nada.
- Todavía no cambia nada de lo que ves.

### v0.13.1 · 8 de diciembre de 2026 · Fórmulas

- Por dentro: los bloques entienden fórmulas en español, como `prop("Kilos") * 2`, `si(prop("Kilos") > 50, "mucho", "poco")` o `dias_entre(hoy(), prop("Fecha"))`. Tienen cuentas, comparaciones y las funciones si, y, o, hoy, dias_entre, sumar_dias, redondear, unir y largo.
- Si una fórmula tiene un error, se explica con palabras simples y en su celda (por ejemplo, «No se puede dividir por cero.»). Las demás celdas se siguen calculando.
- Los cálculos de siempre (total, promedio, cuántos, % y días que faltan) ahora son fórmulas con nombre.
- Una fórmula solo puede leer la cosa que calcula, tiene hasta 500 letras y 12 niveles de paréntesis, y nunca se ejecuta como código.
- Todavía no cambia nada de lo que ves.

### v0.13.0 · 8 de diciembre de 2026 · La receta de un bloque

- Por dentro: la «receta» de un bloque, la forma en que se guardará cada bloque de tus páginas nuevas: de dónde salen sus datos (una carpeta, una categoría, tus gastos), cómo se ve (lista, tabla, tablero, calendario, tarjetas, fila, gráfico, número o anillo) y qué calcula (total, promedio, cuántos, %, días que faltan o una fórmula).
- Toda receta se revisa antes de usarla, la haga quien la haga: solo lo que está en la lista, con topes (un bloque hasta 8 KB, una página hasta 30 bloques) y un mensaje simple si algo no calza. Nada se recorta sin avisar.
- Las vistas que ya armaste por carpeta o por categoría se pueden leer como recetas, así no se pierde ninguna cuando lleguen las páginas.
- Todavía no cambia nada de lo que ves.

## v0.12 · Finanzas para cualquiera

Pasos 204 a 241, del 6 al 8 de diciembre de 2026.

- Finanzas sirve a cualquiera: por semana, mes o año, presupuestos con su período, y la plata que tienes es la de tus cuentas.
- Clic derecho en todo para editar o borrar gastos, ingresos, comidas y pesadas.
- El GitHub ordenado: guía, plantillas, licencia, seguridad, y una versión por cada paso.
- Arreglos que se ven, encontrados con capturas en celular, tablet y PC.
- «Qué hay de nuevo»: lo importante de cada versión te sale al entrar, y todo queda en Ajustes → Novedades.
- Ajustes ordenado: un menú a un lado con sus grupos, y se ve uno a la vez.
- Reportar un problema o una idea desde la web, y ver en qué va.
- Las novedades de cada versión llegan solas.
- Un sistema de diseño: la web usa las mismas medidas en todas partes, y las esquinas de Ajustes llegan a todo.
- Tu IA gasta menos al usar el centro de datos: busca con extractos, edita un trozo de una nota y responde corto.
- Servidor → Flujo: cómo se usa Claude Code en el servidor y dónde se van los tokens.
- Flujo muestra las sesiones más caras, y las vistas elegidas reciben solas sus ventanas nuevas.

### v0.12.37 · 8 de diciembre de 2026 · Safari ya muestra el escritorio

- En Safari el escritorio a veces se veía vacío, solo con la foto: las ventanas quedaban fuera de la pantalla. Ahora se ven donde corresponde.
- DESIGN.md al día: con los seis pasos del plan unidos, todo llega a su meta.

### v0.12.36 · 8 de diciembre de 2026 · Estilo Libreta: papel y tinta, a elección en Ajustes

- Nuevo estilo **Libreta**, para elegir en Ajustes → Apariencia → Estilo, al lado de «Ventana a casa». Es papel y tinta, sin foto ni vidrio. Los títulos van en serif y los rótulos sin mayúsculas. El color va solo en lo que importa: el botón principal, lo elegido y los gráficos. La barra lateral marca dónde estás con una línea al margen, como en un cuaderno. Funciona en claro y oscuro. Cambiar de estilo no borra tu foto, tu color ni tu letra, y «Volver a como venía» deja el estilo que elegiste.
- Arreglo: elegir en Ajustes una letra que no fuera Inter daba un error y no se cargaba.

### v0.12.34 · 7 de diciembre de 2026 · Al entrar, un saludo; y el logo de tu asistente mientras algo carga

- Al entrar, un saludo sobre tu foto desenfocada («Buenas tardes» con tu nombre y la fecha). Cuando llegan tus datos, la foto se aclara y el escritorio aparece entero de una vez.
- Mientras una ventana carga (el chat, Flujo o un archivo del servidor) se ve el logo de tu asistente respirando, sin esqueletos. Si carga en menos de 300 ms no ves nada, y la carga nunca se alarga por la animación.

### v0.12.33 · 7 de diciembre de 2026 · Una ventana vacía al fondo de su columna vuelve a llegar abajo

- Si la última ventana de una columna está vacía, vuelve a llegar hasta abajo en vez de dejar un hueco debajo. Solo se encoge una ventana vacía que tiene otra debajo, para que esa suba.

### v0.12.32 · 7 de diciembre de 2026 · Vacíos y cargando: lo vacío se encoge y lo que tarda muestra su forma

- Mientras llegan tus datos al abrir la web, cada ventana muestra la forma gris de lo que viene en vez de «Nada para hoy», que después se llenaba. Lo mismo al abrir el chat de Martita, el flujo de trabajo y un archivo del servidor.
- Si algo llega en menos de 0,3 segundos no se muestra nada de eso: así no parpadea.
- Una ventana vacía (tareas, movimientos, ahorro, suscripciones, una carpeta) ya no ocupa todo el alto: se achica a su mensaje.

### v0.12.31 · 7 de diciembre de 2026 · Flujo: tokens por día, por semana y cómo gastar menos

- Servidor → Flujo se rehízo: arriba, los tokens de la última semana completa (de lunes a domingo, como la del 30 nov al 6 dic) contra la anterior, el promedio por día con uso, las sesiones y la semana en curso.
- Un gráfico con los tokens de cada día de las últimas tres semanas, con el promedio; cada barra dice lo suyo al pasar o tocarla.
- «Cómo gastar menos»: recomendaciones ordenadas por lo que más ahorran, y cuánto se habría ahorrado cortando las sesiones largas a tiempo.
- Sesiones: las últimas (cuándo, cuánto leyeron, si pasaron el tope) o las más caras. «Por semana» muestra las semanas de lunes a domingo con su cambio.

### v0.12.29 · 7 de diciembre de 2026 · Color: colores parejos y texto que se lee sobre la foto

- El color que eliges en Ajustes se ve un poco más oscuro en el texto en modo claro, y también los colores de «bien», «alerta» y «aviso», para que se lean aunque la foto de fondo sea oscura. Los botones siguen con el color tal cual.
- En modo oscuro, el Grafito ahora se lee: el color del texto nunca queda más oscuro que el del Verde.
- Los tonos suaves de un color (fondos al pasar, lo elegido, los bordes) salen de cinco medidas en toda la web. La interfaz pasa de 106 colores distintos a 20.
- Los ejemplos dentro de los campos se ven igual en todos los navegadores.

### v0.12.28 · 7 de diciembre de 2026 · Movimiento parejo y tres tamaños de pantalla

- Todo lo que se mueve con CSS usa los mismos tiempos: lo que aparece o se cierra, cuatro tiempos (de .15 a .4 s), y lo que late o gira mientras algo carga o piensa, cuatro ritmos. Antes había 21 tiempos distintos.
- Nada que pase una sola vez tarda más de .4 s: las barras y anillos de avance, la foto de la portada y la insignia de avisos llegan más rápido.
- Las luces y logos del asistente laten con ritmos más calmados y parejos.
- La web cambia de forma en tres tamaños de pantalla (celular, tablet y PC) en vez de ocho. Por eso, entre 641 y 700 px la revisión de la noche ahora ocupa la pantalla entera, y entre 701 y 760 px la ficha de una cosa ya no: se abre como ventana, igual que en el PC.

### v0.12.27 · 7 de diciembre de 2026 · El ojo de Martita te mira

- El ojo de Martita (su logo en la barra, en su cajón y en Ajustes) ya no tiene el anillo de afuera: quedan el iris de luces y la pupila.
- La pupila sigue al mouse (o al dedo), pestañea de vez en cuando y cuando la tocas.
- Tiene emociones: se sorprende si la tocas, se pone contenta (ojo en «^») si la tocas tres veces o cuando te acaba de responder, mira hacia arriba con el iris girando mientras piensa y se queda dormida si nadie mueve el mouse en un minuto.
- Si no te mueves, mira para el lado de vez en cuando. Con movimiento reducido se queda quieta.

### v0.12.26 · 7 de diciembre de 2026 · Botones y campos que responden igual en toda la web

- Los botones y los campos tienen el mismo alto en toda la web: 32 px con mouse y 44 px en el teléfono y la tableta, que es lo que pide un dedo. Los compactos (segmentos, píldoras, migas) tienen un alto chico propio. Todo crece con el tamaño de Ajustes.
- Al apretar, un botón se achica un poco, igual en todas partes. Un botón desactivado se ve apagado con la misma transparencia en todos lados y no se puede tocar. Un campo bloqueado sigue mostrando su aviso al pasar el mouse.
- Los botones redondos (el día del calendario, marcar una tarea, cerrar) mantienen su forma, también en el teléfono.
- Mientras un botón trabaja (enviar un reporte, guardar un gasto, crear una cuenta, desconectar una IA, cargar mensajes anteriores) late suave, no cambia de tamaño y no se puede apretar dos veces. Con movimiento reducido no late.
- En el teléfono, los efectos de pasar el mouse ya no se quedan pegados después de tocar.

### v0.12.25 · 7 de diciembre de 2026 · Vidrio y profundidad

- El vidrio queda en tres niveles parejos: fino para las pastillas y botones que flotan sobre la foto, normal para las ventanas y la barra, y grueso (sin desenfoque) para menús y diálogos. Todos llevan una línea de luz arriba, por dentro, que los hace verse como vidrio.
- Dos desenfoques en vez de siete, y los dos siguen lo que eliges en Ajustes: si apagas el desenfoque se apagan los dos. Los botones con texto o ícono sobre la foto no se vuelven del todo transparentes aunque bajes el vidrio al mínimo.
- Las sombras tienen dos capas (una de contacto y otra suave alrededor) y quedan en cuatro; se fueron los brillos de color. El anillo que marca dónde estás al usar el teclado es uno solo y toma tu color.
- En Safari, los paneles que antes se veían sin desenfoque ahora lo tienen.

### v0.12.24 · 6 de diciembre de 2026 · La letra pareja

- La letra de toda la web queda pareja: Inter con su tamaño óptico (los títulos grandes toman solos un corte más fino y cerrado), la separación entre letras se cierra a medida que el texto crece y las etiquetas en mayúscula usan todas la misma.
- Tres pesos de letra en vez de cinco: normal, medio y semi negrita. La negrita queda solo en «Martita» de la barra.
- Los títulos se cortan parejos en dos líneas, los párrafos no dejan una palabra sola al final y las cifras (horas, montos, tablas) no bailan al cambiar.

### v0.12.23 · 6 de diciembre de 2026 · Una guía de diseño de alto nivel

- La guía de diseño de la web (`DESIGN.md`) ahora es un sistema completo: cómo se ve «profesional» y cómo se mide, la letra, el vidrio, las sombras, los estados de cada botón, los componentes y un plan de 6 pasos para llegar. La web todavía no cambia: cambiará en esos pasos.

### v0.12.22 · 6 de diciembre de 2026 · Los subproyectos van dentro del suyo

- En Productividad, los subproyectos (por ejemplo, las fases de un proyecto) salen debajo del proyecto que los contiene, corridos a la derecha y con una línea de su color. Antes salían todos sueltos, al mismo nivel.
- Soltar una tarea sobre un subproyecto la deja en él, no en el proyecto de arriba.

### v0.12.21 · 6 de diciembre de 2026 · Martita te pregunta antes de borrar

- Cuando Martita te propone borrar algo en el chat, bajo su pregunta salen «Sí, bórralo» y «No, déjalo» (sirven 30 minutos, igual que su propuesta). Antes había que escribirle la respuesta.
- Lo que Martita borró queda marcado en rojo al pie de su mensaje: «Borró 1 cosa de tu centro de datos».

### v0.12.20 · 6 de diciembre de 2026 · Conectar tu IA ya no falla

- Al conectar tu IA (Ajustes → Tu IA), la pantalla para dar permiso a veces no abría: el navegador mostraba «No se puede acceder a este sitio web». Pasaba porque la web guardada en el navegador no sabía seguir el salto de dirección que hace GitHub Pages. Ahora esa pantalla va siempre directo a internet, y cualquier otra página con un salto así abre bien.

### v0.12.19 · 6 de diciembre de 2026 · Flujo: las sesiones más caras

- Servidor → Flujo tiene una ventana nueva, «Las sesiones más caras»: las 5 sesiones de Claude Code que más tokens leyeron en la semana, con el primer mensaje que se les escribió, sus turnos, hasta dónde llegó su contexto y cuántas sesiones típicas vale cada una. En «La semana en números», la sesión típica (la mediana).
- Arreglo: si elegías una vista de un apartado (por ejemplo Flujo), se guardaba una copia de sus ventanas y las que se sumaban después no te llegaban. Ahora la vista se recuerda por su nombre, y lo que ya estaba guardado se reconoce solo.

### v0.12.18 · 6 de diciembre de 2026 · Arreglos que reportaron

- En la ficha de cualquier cosa, el menú «⋯» se abría detrás de la ficha y no se podía tocar. Ahora sale encima.
- En Proyectos, un proyecto completo mostraba «100%» saliéndose de su círculo. Ahora cabe.

### v0.12.17 · 6 de diciembre de 2026 · Un script para cada versión

- Por dentro: cada versión nueva se prepara con un solo comando (`scripts/nuevo-paso.mjs`) en vez de tocar a mano cinco archivos, y si otro PR se une antes, `--renumerar` cambia el número de golpe. Para quien usa la web no cambia nada.

### v0.12.16 · 6 de diciembre de 2026 · Dónde se van los tokens

- Una vista nueva en Servidor: **Flujo**. Muestra cómo se usa Claude Code en el servidor durante los últimos 7 días y dónde se van los tokens.
- Arriba, lo que se pasó de su meta, en simple y con qué hacer (por ejemplo: «18 sesiones largas se llevaron el 83 % de los tokens → una tarea por sesión»).
- Después los números contra su meta (contexto al empezar, gasto en sesiones largas, subagentes, CLAUDE.md y la herramienta más pesada), la tendencia de las últimas semanas, la semana en números y lo que más llena el contexto.
- El servidor lo mide solo una vez por hora. Solo lo ve la cuenta dueña del servidor.

### v0.12.15 · 6 de diciembre de 2026 · Tu IA gasta menos al usar el centro de datos

- Al buscar notas, la IA recibe un extracto de cada una (y su ruta) en vez de todo el contenido; para leer una entera usa «ver nodo». Si de verdad necesita todo, lo pide con `completo`.
- Para cambiar una línea de una nota ya no hace falta reenviarla entera: indica el trozo a cambiar y por qué texto. Si el trozo no está, o está repetido, avisa y no toca nada.
- Esas búsquedas tampoco traen ya las propiedades ni la carpeta madre (padre_id) de cada nota, salvo con `completo`.
- Al crear o actualizar una nota, la respuesta es corta (id, título, tipo, estado, ruta y largo) en vez de repetir el contenido.
- Se publica a mano (`supabase functions deploy mcp`) después de unir el PR.

### v0.12.14 · 6 de diciembre de 2026 · Todo con las mismas medidas

- La web usa una sola escala de tamaños de letra, de esquinas, de sombras y de tiempos de animación, en vez de cientos de números sueltos. Se nota poco: algunos textos crecen o se achican medio punto.
- Ajustes → Esquinas ahora cambia todas las esquinas, no solo las de las ventanas: con «Rectas» quedan rectos también los botones, los campos y las tarjetas.
- Una guía de diseño (DESIGN.md) y una prueba que no deja volver los números sueltos.

### v0.12.13 · 6 de diciembre de 2026 · Las novedades ya te aparecen

- La ventana «Qué hay de nuevo» no salía: la web no guardaba qué novedades ya habías visto. Ya se guarda, y la ventana sale cuando hay algo destacado.
- Si tu cuenta nunca guardó qué viste, te mostramos lo destacado de las últimas dos semanas (antes, nada).
- Las novedades destacadas vienen con una imagen.
- «Arreglado en vX» de tus reportes ya no se repite: ahora se guarda que te avisamos.

### v0.12.12 · 6 de diciembre de 2026 · Las novedades llegan solas

- Cada versión de la web trae su propia novedad y aparece en «Qué hay de nuevo» y en Ajustes → Novedades apenas se publica, sin pasos a mano.
- Las novedades que ya estaban siguen ahí.

### v0.12.11 · 6 de diciembre de 2026 · Reportar un problema

- Nuevo en Ajustes → Reportes: un botón para contar algo que falla o mandar una idea. Eliges cuál, lo cuentas con tus palabras y envías. Nada más es obligatorio.
- Lo demás aparece solo cuando sirve: si algo falla, si te deja seguir y qué esperabas que pasara. La captura es opcional: la eliges, la arrastras o la pegas con Ctrl+V.
- La web adjunta sola la versión, la pantalla, el navegador y los últimos errores, para entender el problema. Nunca tus notas, tus gastos ni nada tuyo, y puedes ver exactamente qué se envía.
- Cuando algo falla, el aviso de abajo trae un botón «Reportar».
- Al enviar, la ventana te da las gracias. En «Mis reportes» ves cada uno con su estado (recibido, visto, en arreglo, arreglado o no se arregla) y la respuesta, y cuando uno queda arreglado te avisamos al entrar.
- Puedes mandar todos los que quieras. Cada cuenta ve solo lo suyo, y los reportes no se publican en GitHub.

### v0.12.10 · 6 de diciembre de 2026 · El menú de Ajustes queda quieto

- En el computador, el título «Ajustes» y su menú ya no se mueven al bajar: solo se desplaza el grupo que estás viendo. Antes el menú subía con la página hasta pegarse arriba.

### v0.12.9 · 6 de diciembre de 2026 · Ajustes ordenado

- Ajustes ya no es una pared de ventanas en dos columnas desparejas. Ahora tiene un menú a la izquierda con seis grupos: Tu cuenta, Apariencia, Barra y escritorio, Tu asistente, Tu IA y Novedades. A la derecha se ve solo el grupo que elegiste.
- Cada grupo dice en el menú qué tiene adentro (tu @usuario, el nombre de tu asistente, la versión de la web).
- Lo de la apariencia quedó junto: modo, color, fondo, vidrio, esquinas, tamaño y letra, en un solo lugar.
- «Mover el fondo al recorrer el escritorio infinito» se mudó a «Barra y escritorio», junto al minimapa.
- En el teléfono primero ves la lista; al tocar un grupo entras a su página, y «‹ Ajustes» te devuelve.
- Los botones quedan parejos, sin uno solo en la última fila, y tu @usuario y tu nombre tienen campos bonitos.

### v0.12.8 · 6 de diciembre de 2026 · Qué hay de nuevo

- Cuando la web trae algo importante, te sale una ventana «Qué hay de nuevo» la primera vez que entras con esa versión. Sale una sola vez; si te saltaste varias versiones, te muestra todo lo que llegó.
- En Ajustes hay una ventana nueva, «Novedades», con lo que trajo cada versión, lo más nuevo arriba.
- Las escribe la cuenta dueña de la web, desde esa misma ventana de Ajustes; las demás cuentas solo las leen.
- Si recién creas tu cuenta, no te llega todo lo de antes: empiezas al día.

### v0.12.7 · 6 de diciembre de 2026 · Arreglos que se ven

- Los avisos de abajo se van solos a los pocos segundos, y se cierran al tocarlos. Antes, «Todavía no tienes nodos» o «Nova está listo» quedaban encima de todo hasta el siguiente aviso. Los que dicen algo en curso («Cargando tu grafo…») siguen hasta que termina.
- Barra lateral «Solo íconos»: la rayita de abajo, antes de Archivos, se veía como un cuadrado gris. Ahora es una rayita, como la de arriba.
- Finanzas y Salud en modo oscuro: «Anotar gasto» y los otros botones del color del bloque se leen (letra oscura sobre el color claro). Antes era letra blanca sobre turquesa claro.
- La pantalla de entrada ya no queda más alta que la pantalla (abajo se veía una franja sin fondo).

### v0.12.6 · 6 de diciembre de 2026 · Una versión por cada paso

- Cada cambio que entró a `main` es un paso, numerado en orden desde el 1, y cada paso tiene su versión desde la v0.0.0. La de hoy es la v0.12.6.
- La web, el agente y este registro muestran el número nuevo; en Ajustes se ve igual que antes.

### v0.12.5 · 6 de diciembre de 2026 · Tu plata sin restar dos veces

- Finanzas: la plata que tienes es la suma de los saldos de tus cuentas (sin el ahorro), lo mismo que dice Cuentas. Antes restaba además los gastos sin cuenta, que el saldo ajustado con el banco ya incluía, y podía salir negativa.
- Si hay gastos o ingresos sin cuenta, un aviso dice cuántos son y cuánto suman, y «Ver» lleva al mes del más viejo. En Movimientos salen marcados «sin cuenta»: se les pone una con clic derecho → Editar.

### v0.12.4 · 6 de diciembre de 2026 · Tu plata de verdad y clic derecho en todo

- Finanzas: el número grande es **la plata que tienes** (el saldo de tus cuentas, sin el ahorro). No se reinicia con la semana, el mes o el año: lo que no gastaste un mes sigue ahí el siguiente. De un período pasado, dice con cuánto lo cerraste.
- Debajo, lo que **entró y salió** en el período y si sobró o faltó; y, si tus categorías tienen presupuesto, su barra aparte («Presupuesto: $X de $Y»). Lo que te propone gastar por día nunca pasa de la plata que tienes.
- Si nunca ajustaste el saldo de tus cuentas, te avisa que el número sale solo de lo anotado y cómo hacer que cuadre con el banco («Ajustar»).
- **Clic derecho en todo** (o dejar el dedo apretado): los gastos, ingresos y lo movido al ahorro, las comidas y las pesadas se pueden editar (cuánto, qué fue, categoría, cuenta, día) o borrar, con «Deshacer». Las cuentas, categorías, suscripciones, objetivos, hábitos, alimentos, plantas, post-its, ramos y proyectos también tienen su menú para editarlos.

### v0.12.3 · 6 de diciembre de 2026 · GitHub Actions no corre: las pruebas quedan a mano y la web se queda en docs/

### v0.12.2 · 6 de diciembre de 2026 · Finanzas para cualquiera

Finanzas para cualquiera, le entre la plata por semana, por mes o por año. **Pega el SQL `0043_finanzas_por_periodo.sql`** en Supabase: sin él todo funciona, pero el formulario de las categorías sigue pidiendo «Presupuesto semanal».

- Gastos se ve también por **año**: «Semana | Mes | Año». En un año, la barra de abajo muestra sus 12 meses (tocar uno lo abre). La tarjeta de Gastos del escritorio habla del período que dejaste.
- Las categorías tienen **«Presupuesto» y «Período»** (Semanal, Mensual o Anual). Se lleva solo al período que miras: uno mensual en un año es × 12; en una semana, la parte de esos 7 días. Las que tenían presupuesto semanal pasan solas.
- «Lo que entró y salió» habla del período elegido, suma lo que **apartaste** y dice qué parte de lo que entró te quedó.
- Una semana sin ingresos de alguien a quien le pagan por mes ya no dice que falta anotar: sugiere mirarlo por mes.
- **Anotar** funciona desde cero: sin cuentas ofrece crear una ahí mismo; sin categorías el gasto queda «por revisar»; se puede elegir **otro día** además de hoy y ayer.
- **Apartar**: montos a la medida de lo que te entra (5, 10 y 20% de un mes) y se elige desde qué cuenta. La cuenta del día a día es la que más usas (ya no depende de su nombre).
- **Objetivo de ahorro**: cuánto apartar por semana y por mes; sin fecha, te pide ponerle una.
- **Suscripciones**: también semanales; las anuales cobran una vez al año (antes salían cada mes). Con «Fecha de cobro» se ven sus días aunque no anotes el cobro. Se editan desde la lista.

### v0.12.1 · 6 de diciembre de 2026 · El GitHub ordenado: guía, plantillas, licencia, seguridad y pruebas

### v0.12.0 · 6 de diciembre de 2026 · Finanzas por semana o por mes

- Finanzas: Gastos se ve por semana o por mes («Semana | Mes», se recuerda en cada navegador). El presupuesto del mes es el semanal × días del mes / 7, y «Últimas 8 semanas» pasa a «Últimos 8 meses».
- Finanzas: sin presupuesto, lo que te queda sale de lo que te entró. Antes los ingresos no contaban y decía «te pasaste» por todo lo gastado.

## v0.11 · La versión se ve en la web

Pasos 200 a 203, el 6 de diciembre de 2026.

### v0.11.3 · 6 de diciembre de 2026 · Fuera lo que corría en el PC

- Se van los programas que corrían en el PC: el lector del portal de la U (notas y asistencia) y el radar de novedades. También el importador de Notion, que solo sirvió para la mudanza. Lo que ya trajeron se queda.
- Ya no sale el aviso «La asistencia de la U: todavía no llega nada».
- Las notas que trajo el portal de la U se pueden editar como cualquier otra.

### v0.11.2 · 6 de diciembre de 2026 · La versión se ve en la web

La primera versión que la web muestra con número (pasos 201 y 202).

- README nuevo y corto, con una captura y un dibujo de cómo está armado; la historia paso a paso pasa a `HISTORIAL.md`.
- Los SQL repetidos se renombran (0040, 0041 y 0042), sin cambiar lo que hacen.
- El número de versión se ve en Ajustes (al pie de «Tu cuenta», con «Qué cambió») y en el agente.

### v0.11.1 · 6 de diciembre de 2026 · README nuevo y corto, historial y registro de cambios

### v0.11.0 · 6 de diciembre de 2026 · Arreglo: «Mis calendarios» muestra también las áreas con hábitos con hora

## v0.10 · Hábitos con hora, actualizaciones solas y proyectos compartidos

Pasos 187 a 199, el 5 de diciembre de 2026.

- Los hábitos tienen días (con botones), hora, «hasta» y varios checks al día (ej. 8 vasos de agua), y salen en el calendario.
- Al publicar una versión nueva, todos la ven: la web se pone al día sola al volver a la pestaña.
- Proyectos compartidos con otras cuentas por @usuario, como editor o lector, y tu perfil.
- Conectar dos cosas como una frase («está bloqueada por»), también dentro de un proyecto compartido.
- Los hábitos y todos los tipos se ven igual en todas las cuentas.

- **v0.10.12** · Todos los tipos iguales en todas las cuentas ([#175](https://github.com/aguwo/Centro-de-Datos/pull/175))
- **v0.10.11** · Conexiones en proyectos compartidos y conectar como una frase ([#176](https://github.com/aguwo/Centro-de-Datos/pull/176))
- **v0.10.10** · Días del hábito, solo los botones ([#174](https://github.com/aguwo/Centro-de-Datos/pull/174))
- **v0.10.9** · Los hábitos iguales en todas las cuentas (un solo SQL) ([#173](https://github.com/aguwo/Centro-de-Datos/pull/173))
- **v0.10.8** · Proyectos compartidos y tu perfil: editores y lectores por @usuario ([#172](https://github.com/aguwo/Centro-de-Datos/pull/172))
- **v0.10.7** · El actualizador no deja mezclas de versiones pegadas ([#171](https://github.com/aguwo/Centro-de-Datos/pull/171))
- **v0.10.6** · El actualizador se instala desde la página ([#170](https://github.com/aguwo/Centro-de-Datos/pull/170))
- **v0.10.5** · La web se recarga sola al volver a la pestaña ([#169](https://github.com/aguwo/Centro-de-Datos/pull/169))
- **v0.10.4** · Todos ven la versión nueva al publicar ([#168](https://github.com/aguwo/Centro-de-Datos/pull/168))
- **v0.10.3** · Hábitos de varios checks al día ([#166](https://github.com/aguwo/Centro-de-Datos/pull/166))
- **v0.10.2** · El cuándo de un hábito, simple (días, hora y hasta) ([#165](https://github.com/aguwo/Centro-de-Datos/pull/165))
- **v0.10.1** · Los hábitos con hora se ven en el calendario ([#164](https://github.com/aguwo/Centro-de-Datos/pull/164))
- **v0.10.0** · Los días del hábito se eligen con botones ([#163](https://github.com/aguwo/Centro-de-Datos/pull/163))

## v0.9 · Martita en la web y varias cuentas

Pasos 174 a 186, del 4 de diciembre de 2026 al 5 de diciembre de 2026.

- El buzón de Martita y su chat en la web, con su voz («Escuchar»).
- Varias cuentas: cada una conecta su propia IA por MCP (Ajustes → «Tu IA»); Martita y el Servidor quedan para la cuenta dueña.
- Entrar con Google en vez del enlace por correo, y una bienvenida para crear tu asistente.
- Cada cuenta queda aislada también al escribir.
- Fuera EV@ y BancoEstado, para rehacerlos desde cero.

- **v0.9.12** · Aislamiento entre cuentas al escribir: ninguna cuenta puede apuntar a nodos ni tipos de otra ([#162](https://github.com/aguwo/Centro-de-Datos/pull/162))
- **v0.9.11** · Los hábitos tienen su hora ([#161](https://github.com/aguwo/Centro-de-Datos/pull/161))
- **v0.9.10** · Salir de la cuenta cierra solo este navegador (antes cortaba también la sesión de Martita y del panel del servidor) ([#160](https://github.com/aguwo/Centro-de-Datos/pull/160))
- **v0.9.9** · Bienvenida: crear tu asistente (nombre y logo animado) y conectar tu IA ([#159](https://github.com/aguwo/Centro-de-Datos/pull/159))
- **v0.9.8** · Tu IA: una tarjeta por IA y el conector pide OAuth también sin sesión ([#158](https://github.com/aguwo/Centro-de-Datos/pull/158))
- **v0.9.7** · Entrar con Google en vez del enlace por correo (la web y la página de permiso del MCP) ([#157](https://github.com/aguwo/Centro-de-Datos/pull/157))
- **v0.9.6** · Tu IA en Ajustes, y el chat con Martita y el Servidor solo para la cuenta dueña ([#156](https://github.com/aguwo/Centro-de-Datos/pull/156))
- **v0.9.5** · Fuera EV@ y BancoEstado, para rehacerlos desde cero ([#155](https://github.com/aguwo/Centro-de-Datos/pull/155))
- **v0.9.4** · Panel del servidor: %CPU de cada proceso en el último intervalo ([#154](https://github.com/aguwo/Centro-de-Datos/pull/154))
- **v0.9.3** · Escuchar a Martita en el chat web ([#153](https://github.com/aguwo/Centro-de-Datos/pull/153))
- **v0.9.2** · Arreglo: consultar_registros devuelve el id de cada registro ([#152](https://github.com/aguwo/Centro-de-Datos/pull/152))
- **v0.9.1** · Chat con Martita en la web ([#151](https://github.com/aguwo/Centro-de-Datos/pull/151))
- **v0.9.0** · Buzón de Martita (martita_mensajes) ([#150](https://github.com/aguwo/Centro-de-Datos/pull/150))

## v0.8 · El árbol, el radar y el panel del servidor

Pasos 161 a 173, del 29 de noviembre de 2026 al 3 de diciembre de 2026.

- Cada cosa guarda su carpeta (`padre_id`): el árbol deja de adivinarse.
- El radar de Martita busca novedades de tus temas.
- Todos los chats leen la misma guía del agente.
- El apartado Servidor: el servidor de la casa en vivo (CPU, memoria, disco, servicios), sin abrirlo a internet, y su explorador de archivos.
- Subproyectos dentro de su proyecto.

- **v0.8.12** · Panel del servidor: no dar el servidor por caído cuando se corta el tiempo real ([#149](https://github.com/aguwo/Centro-de-Datos/pull/149))
- **v0.8.11** · Panel del servidor: nombres claros para las tareas programadas ([#148](https://github.com/aguwo/Centro-de-Datos/pull/148))
- **v0.8.10** · Panel del servidor: explorador de archivos, más datos y nombres claros de los procesos ([#147](https://github.com/aguwo/Centro-de-Datos/pull/147))
- **v0.8.9** · Subproyectos dentro de su proyecto en el apartado Proyectos ([#146](https://github.com/aguwo/Centro-de-Datos/pull/146))
- **v0.8.8** · Panel del servidor en vivo ([#145](https://github.com/aguwo/Centro-de-Datos/pull/145))
- **v0.8.7** · Archivos con el árbol nuevo (Bandeja primero, Terminado, reordenar arrastrando) ([#144](https://github.com/aguwo/Centro-de-Datos/pull/144))
- **v0.8.6** · Limpieza del árbol (sin puente, sin pertenece_a, sin nivel) ([#143](https://github.com/aguwo/Centro-de-Datos/pull/143))
- **v0.8.5** · El conector, EV@ y el radar guardan la carpeta en padre_id ([#142](https://github.com/aguwo/Centro-de-Datos/pull/142))
- **v0.8.4** · La web guarda dónde está cada cosa en padre_id ([#141](https://github.com/aguwo/Centro-de-Datos/pull/141))
- **v0.8.3** · El árbol se guarda en padre_id ([#140](https://github.com/aguwo/Centro-de-Datos/pull/140))
- **v0.8.2** · ver_arbol corto e ids cortos (reemplaza #136) ([#139](https://github.com/aguwo/Centro-de-Datos/pull/139))
- **v0.8.1** · Todos los chats leen la misma guía ([#138](https://github.com/aguwo/Centro-de-Datos/pull/138))
- **v0.8.0** · El radar de Martita busca novedades y oportunidades ([#137](https://github.com/aguwo/Centro-de-Datos/pull/137))

## v0.7 · Archivos, la ficha y el editor de apartados

Pasos 133 a 160, del 14 de noviembre de 2026 al 16 de noviembre de 2026.

- Archivos: todo tu árbol como carpetas, con vistas por carpeta y arrastrar para ordenar.
- La ficha nueva de cualquier cosa, con su grafo de conexiones.
- Editar los apartados: arrastrar piezas, agrandarlas, deshacer y vista celular.
- El buscador con la barra espaciadora, el clic derecho en todas partes y Martita en la barra con sus avisos.
- Hora en las tareas y arrastrar tareas y eventos en el calendario.

- **v0.7.27** · La barra se desliza suave de un apartado a otro ([#135](https://github.com/aguwo/Centro-de-Datos/pull/135))
- **v0.7.26** · Clic derecho sobre tareas, eventos y todo lo tuyo, en cualquier parte ([#134](https://github.com/aguwo/Centro-de-Datos/pull/134))
- **v0.7.25** · Hora en las tareas y arrastrar tareas y eventos en el calendario ([#133](https://github.com/aguwo/Centro-de-Datos/pull/133))
- **v0.7.24** · Agrandar piezas tirando de la esquina y vista celular en el editor ([#132](https://github.com/aguwo/Centro-de-Datos/pull/132))
- **v0.7.23** · Arreglar «Editar vista» de Archivos ([#131](https://github.com/aguwo/Centro-de-Datos/pull/131))
- **v0.7.22** · Barra más limpia ([#130](https://github.com/aguwo/Centro-de-Datos/pull/130))
- **v0.7.21** · Martita en la barra, con sus avisos ([#129](https://github.com/aguwo/Centro-de-Datos/pull/129))
- **v0.7.20** · Barra que respira o que se esconde sola ([#128](https://github.com/aguwo/Centro-de-Datos/pull/128))
- **v0.7.19** · Buscador con la barra espaciadora ([#127](https://github.com/aguwo/Centro-de-Datos/pull/127))
- **v0.7.18** · Insignias vivas en la barra lateral ([#126](https://github.com/aguwo/Centro-de-Datos/pull/126))
- **v0.7.17** · Arrastrar, panel de piezas y deshacer ([#125](https://github.com/aguwo/Centro-de-Datos/pull/125))
- **v0.7.16** · Editar los apartados ([#124](https://github.com/aguwo/Centro-de-Datos/pull/124))
- **v0.7.15** · Vistas por carpeta en Archivos ([#123](https://github.com/aguwo/Centro-de-Datos/pull/123))
- **v0.7.14** · Cuestionarios y material de EV@ ([#122](https://github.com/aguwo/Centro-de-Datos/pull/122))
- **v0.7.13** · Aviso de datos viejos arriba de Hoy ([#121](https://github.com/aguwo/Centro-de-Datos/pull/121))
- **v0.7.12** · Minimapa a elegir (Miniatura, Puntos, Punto con nombre, Lista) ([#120](https://github.com/aguwo/Centro-de-Datos/pull/120))
- **v0.7.11** · Minimapa sin caja, puntos de vidrio y bolita iridiscente ([#119](https://github.com/aguwo/Centro-de-Datos/pull/119))
- **v0.7.10** · Minimapa como magnetic select ([#118](https://github.com/aguwo/Centro-de-Datos/pull/118))
- **v0.7.9** · Ramo aparte de Tópico; Tópico queda general ([#117](https://github.com/aguwo/Centro-de-Datos/pull/117))
- **v0.7.8** · Barras de desplazamiento mínimas ([#116](https://github.com/aguwo/Centro-de-Datos/pull/116))
- **v0.7.7** · Barra de vista de Archivos mínima y a la derecha ([#115](https://github.com/aguwo/Centro-de-Datos/pull/115))
- **v0.7.6** · Barra imán, opciones que se deslizan y grafo movible ([#114](https://github.com/aguwo/Centro-de-Datos/pull/114))
- **v0.7.5** · Zoom de la web en el clic derecho ([#113](https://github.com/aguwo/Centro-de-Datos/pull/113))
- **v0.7.4** · Crecer el árbol en Archivos ([#112](https://github.com/aguwo/Centro-de-Datos/pull/112))
- **v0.7.3** · La ficha nueva con su grafo de conexiones ([#111](https://github.com/aguwo/Centro-de-Datos/pull/111))
- **v0.7.2** · Archivos cómodo como el Explorador de Windows ([#110](https://github.com/aguwo/Centro-de-Datos/pull/110))
- **v0.7.1** · Formas genéricas por categoría en Archivos ([#109](https://github.com/aguwo/Centro-de-Datos/pull/109))
- **v0.7.0** · Archivos, todo el árbol como carpetas ([#108](https://github.com/aguwo/Centro-de-Datos/pull/108))

## v0.6 · Movimiento, Hoy y la revisión de la noche

Pasos 122 a 132, del 11 de noviembre de 2026 al 14 de noviembre de 2026.

- El escritorio infinito y la barra se mueven con un resorte suave.
- La dona de gastos.
- Hoy es una sola lista con todo lo de hoy: tareas, hábitos, eventos y clases.
- La revisión de la noche, paso a paso.
- El escritorio muestra lo de ahora; cada apartado guarda todo.

- **v0.6.10** · Separar el escritorio infinito de los apartados ([#106](https://github.com/aguwo/Centro-de-Datos/pull/106))
- **v0.6.9** · Revisión de la noche completa ([#107](https://github.com/aguwo/Centro-de-Datos/pull/107))
- **v0.6.8** · Íconos rellenos y redondeados (Fluent) ([#105](https://github.com/aguwo/Centro-de-Datos/pull/105))
- **v0.6.7** · Hoy es una sola lista con todo lo de hoy ([#102](https://github.com/aguwo/Centro-de-Datos/pull/102))
- **v0.6.6** · La barra de tareas se mueve con el resorte de la cámara ([#104](https://github.com/aguwo/Centro-de-Datos/pull/104))
- **v0.6.5** · Revisión de la noche (parte 1) ([#103](https://github.com/aguwo/Centro-de-Datos/pull/103))
- **v0.6.4** · La rueda de Finanzas, una dona por categoría y animada ([#98](https://github.com/aguwo/Centro-de-Datos/pull/98))
- **v0.6.3** · Subir notas y asistencia de la U cada 3 horas ([#101](https://github.com/aguwo/Centro-de-Datos/pull/101))
- **v0.6.2** · Vista «Plan» para Hoy ([#100](https://github.com/aguwo/Centro-de-Datos/pull/100))
- **v0.6.1** · Barra lateral limpia con globo, atajos y tu foto ([#99](https://github.com/aguwo/Centro-de-Datos/pull/99))
- **v0.6.0** · Animaciones suaves en el escritorio infinito ([#97](https://github.com/aguwo/Centro-de-Datos/pull/97))

## v0.5 · Finanzas

Pasos 114 a 121, del 7 de noviembre de 2026 al 10 de noviembre de 2026.

- El apartado Finanzas: gastos de la semana contra el presupuesto, ahorro y suscripciones.

- **v0.5.7** · Marcar tareas y hábitos se ve al instante ([#96](https://github.com/aguwo/Centro-de-Datos/pull/96))
- **v0.5.6** · Retroceder el día en Hábitos, como en Dieta ([#95](https://github.com/aguwo/Centro-de-Datos/pull/95))
- **v0.5.5** · Los avisos de BancoEstado se anotan solos ([#94](https://github.com/aguwo/Centro-de-Datos/pull/94))
- **v0.5.4** · Finanzas en el escritorio infinito ([#93](https://github.com/aguwo/Centro-de-Datos/pull/93))
- **v0.5.3** · Ventana «Anotar» de Finanzas ([#92](https://github.com/aguwo/Centro-de-Datos/pull/92))
- **v0.5.2** · Bloque Suscripciones de Finanzas ([#91](https://github.com/aguwo/Centro-de-Datos/pull/91))
- **v0.5.1** · Bloque Ahorro de Finanzas ([#90](https://github.com/aguwo/Centro-de-Datos/pull/90))
- **v0.5.0** · Apartado Finanzas con bloques (Gastos completo) ([#89](https://github.com/aguwo/Centro-de-Datos/pull/89))

## v0.4 · Salud

Pasos 93 a 113, del 6 de noviembre de 2026 al 7 de noviembre de 2026.

- El apartado Salud: peso, hábitos, ejercicio con rutinas y kilos, y dieta con calorías y macros.
- Buscar alimentos en Open Food Facts.
- Salud en el escritorio infinito, con lo clave de cada bloque.

- **v0.4.20** · Flechas ← → ↑ ↓ en el escritorio infinito ([#88](https://github.com/aguwo/Centro-de-Datos/pull/88))
- **v0.4.19** · Salud en el escritorio infinito, vistas Bento y Anillos (se eligen en Ajustes) ([#87](https://github.com/aguwo/Centro-de-Datos/pull/87))
- **v0.4.18** · Salud en el escritorio infinito, una columna por bloque ([#86](https://github.com/aguwo/Centro-de-Datos/pull/86))
- **v0.4.17** · Arreglo al anotar el primer alimento del día ([#85](https://github.com/aguwo/Centro-de-Datos/pull/85))
- **v0.4.16** · Salud en el escritorio infinito con lo clave de cada bloque ([#84](https://github.com/aguwo/Centro-de-Datos/pull/84))
- **v0.4.15** · Corregir o borrar tus pesadas desde Salud ([#83](https://github.com/aguwo/Centro-de-Datos/pull/83))
- **v0.4.14** · El + de una comida abre una ventana flotante ([#82](https://github.com/aguwo/Centro-de-Datos/pull/82))
- **v0.4.13** · Editar el objetivo de peso y crear hábitos desde Salud ([#81](https://github.com/aguwo/Centro-de-Datos/pull/81))
- **v0.4.12** · Salud más ordenada a la vista (un bloque, un color) ([#80](https://github.com/aguwo/Centro-de-Datos/pull/80))
- **v0.4.11** · Hoja de ruta: Salud con Dieta terminada ([#79](https://github.com/aguwo/Centro-de-Datos/pull/79))
- **v0.4.10** · Salud en el escritorio infinito ([#78](https://github.com/aguwo/Centro-de-Datos/pull/78))
- **v0.4.9** · Buscar alimentos en Open Food Facts ([#77](https://github.com/aguwo/Centro-de-Datos/pull/77))
- **v0.4.8** · Las ventanas de Salud siguen el vidrio de Ajustes ([#76](https://github.com/aguwo/Centro-de-Datos/pull/76))
- **v0.4.7** · Selector de bloques animado en Salud ([#75](https://github.com/aguwo/Centro-de-Datos/pull/75))
- **v0.4.6** · Salud en una página con bloques, y la Dieta simple ([#74](https://github.com/aguwo/Centro-de-Datos/pull/74))
- **v0.4.5** · Rutinas de entreno con ejercicios, kilos y progreso ([#73](https://github.com/aguwo/Centro-de-Datos/pull/73))
- **v0.4.4** · La Dieta como Samsung Health ([#72](https://github.com/aguwo/Centro-de-Datos/pull/72))
- **v0.4.3** · Vista Hábitos completa y sin «Ocultar números» ([#71](https://github.com/aguwo/Centro-de-Datos/pull/71))
- **v0.4.2** · Salud en tres vistas, Ejercicio, Hábitos y Dieta ([#70](https://github.com/aguwo/Centro-de-Datos/pull/70))
- **v0.4.1** · Salud con vista Diario ([#69](https://github.com/aguwo/Centro-de-Datos/pull/69))
- **v0.4.0** · Apartado Salud con Panel ([#68](https://github.com/aguwo/Centro-de-Datos/pull/68))

## v0.3 · Proyectos y Esta semana

Pasos 81 a 92, el 6 de noviembre de 2026.

- La galería de proyectos, con portadas, avance, ritmo y plazo.
- Esta semana: tus 7 días de un vistazo.

- **v0.3.11** · Portadas de puro color en Universidad (sin dibujos) ([#67](https://github.com/aguwo/Centro-de-Datos/pull/67))
- **v0.3.10** · Arreglo: sacar la vista Horario de Esta semana ([#66](https://github.com/aguwo/Centro-de-Datos/pull/66))
- **v0.3.9** · Elegir la vista de un apartado (Esta semana: Columnas u Horario) ([#65](https://github.com/aguwo/Centro-de-Datos/pull/65))
- **v0.3.8** · Esta semana (vista Columnas) ([#64](https://github.com/aguwo/Centro-de-Datos/pull/64))
- **v0.3.7** · Arreglo: el porcentaje cabe dentro del anillo de la galería ([#63](https://github.com/aguwo/Centro-de-Datos/pull/63))
- **v0.3.6** · Arreglo: el porcentaje del anillo de avance queda dentro del anillo ([#62](https://github.com/aguwo/Centro-de-Datos/pull/62))
- **v0.3.5** · Las tareas viajan con suavidad entre columnas del tablero ([#61](https://github.com/aguwo/Centro-de-Datos/pull/61))
- **v0.3.4** · Proyectos: cada columna del tablero se desliza por dentro, con barra delgada ([#60](https://github.com/aguwo/Centro-de-Datos/pull/60))
- **v0.3.3** · Proyectos: animaciones que no se repiten y tablero con scroll por columna ([#59](https://github.com/aguwo/Centro-de-Datos/pull/59))
- **v0.3.2** · Siguiente paso, Ritmo y Plazo en la página del proyecto ([#58](https://github.com/aguwo/Centro-de-Datos/pull/58))
- **v0.3.1** · Foto de portada en cada proyecto ([#57](https://github.com/aguwo/Centro-de-Datos/pull/57))
- **v0.3.0** · Galería de proyectos con portadas, avance y ritmo ([#56](https://github.com/aguwo/Centro-de-Datos/pull/56))

## v0.2 · Universidad, Ajustes y la barra lateral

Pasos 49 a 80, del 3 de noviembre de 2026 al 5 de noviembre de 2026.

- Objetivos con sus números y el semestre que avanza por ramos aprobados.
- El apartado Universidad: notas, ponderaciones, «¿cuánto necesito?» y asistencia.
- Ajustes con la apariencia de la web, y la barra lateral personalizable.

- **v0.2.31** · Escritorio: una sola forma de enfocar al volver ([#55](https://github.com/aguwo/Centro-de-Datos/pull/55))
- **v0.2.30** · Escritorio: cámara en píxeles enteros de la pantalla ([#54](https://github.com/aguwo/Centro-de-Datos/pull/54))
- **v0.2.29** · EV@ automático (entregas como tareas del ramo) ([#53](https://github.com/aguwo/Centro-de-Datos/pull/53))
- **v0.2.28** · Escritorio: redibuja el vidrio tras cualquier toque en la barra ([#52](https://github.com/aguwo/Centro-de-Datos/pull/52))
- **v0.2.27** · Escritorio: sin franja oscura tras tocar un ícono de la barra ([#51](https://github.com/aguwo/Centro-de-Datos/pull/51))
- **v0.2.26** · Calendario: la hora va debajo del nombre ([#50](https://github.com/aguwo/Centro-de-Datos/pull/50))
- **v0.2.25** · Calendario: evaluaciones legibles sobre las clases ([#49](https://github.com/aguwo/Centro-de-Datos/pull/49))
- **v0.2.24** · Calendario: color de cada ramo y títulos sin el día ([#48](https://github.com/aguwo/Centro-de-Datos/pull/48))
- **v0.2.23** · Costado de Proyectos flotante y nombres de la barra enteros ([#47](https://github.com/aguwo/Centro-de-Datos/pull/47))
- **v0.2.22** · Barra lateral: sin cortes junto a ella y retraer al lado de Ajustes ([#46](https://github.com/aguwo/Centro-de-Datos/pull/46))
- **v0.2.21** · Barra lateral: animaciones suaves ([#45](https://github.com/aguwo/Centro-de-Datos/pull/45))
- **v0.2.20** · Barra lateral: sin transparencias, retraíble y ordenable arrastrando ([#44](https://github.com/aguwo/Centro-de-Datos/pull/44))
- **v0.2.19** · Barra lateral personalizable desde Ajustes ([#43](https://github.com/aguwo/Centro-de-Datos/pull/43))
- **v0.2.18** · Universidad sin texto del mínimo, «Lo que viene» parejo y «+ Nuevo» a la derecha ([#42](https://github.com/aguwo/Centro-de-Datos/pull/42))
- **v0.2.17** · Arreglo: asistencia con una barra delgada en vez del anillo ([#41](https://github.com/aguwo/Centro-de-Datos/pull/41))
- **v0.2.16** · Arreglo: sin anillo de «evaluado» en las tarjetas de los ramos ([#40](https://github.com/aguwo/Centro-de-Datos/pull/40))
- **v0.2.15** · Color fijo por ramo o proyecto ([#39](https://github.com/aguwo/Centro-de-Datos/pull/39))
- **v0.2.14** · Rediseño del apartado Universidad ([#37](https://github.com/aguwo/Centro-de-Datos/pull/37))
- **v0.2.13** · Ajustes (modo, color, fondo, vidrio, letra) y sin barra arriba ([#38](https://github.com/aguwo/Centro-de-Datos/pull/38))
- **v0.2.12** · Nota del portal en verde y con candado ([#36](https://github.com/aguwo/Centro-de-Datos/pull/36))
- **v0.2.11** · Las notas del portal no se cambian a mano ([#35](https://github.com/aguwo/Centro-de-Datos/pull/35))
- **v0.2.10** · No subir clases que todavía no pasan ([#34](https://github.com/aguwo/Centro-de-Datos/pull/34))
- **v0.2.9** · Subir notas y asistencia de la U al prender el PC ([#33](https://github.com/aguwo/Centro-de-Datos/pull/33))
- **v0.2.8** · Notas y asistencia de la U desde tu PC ([#32](https://github.com/aguwo/Centro-de-Datos/pull/32))
- **v0.2.7** · Syllabus en la página del ramo ([#31](https://github.com/aguwo/Centro-de-Datos/pull/31))
- **v0.2.6** · Cierre del día con Martita ([#30](https://github.com/aguwo/Centro-de-Datos/pull/30))
- **v0.2.5** · README: lo hecho por módulo (con PR y SQL) y la hoja de ruta ([#29](https://github.com/aguwo/Centro-de-Datos/pull/29))
- **v0.2.4** · Apartado Universidad ([#28](https://github.com/aguwo/Centro-de-Datos/pull/28))
- **v0.2.3** · El semestre avanza por ramos aprobados ([#27](https://github.com/aguwo/Centro-de-Datos/pull/27))
- **v0.2.2** · Objetivos dentro de su área, agrupando sus proyectos ([#26](https://github.com/aguwo/Centro-de-Datos/pull/26))
- **v0.2.1** · Enlace de cada proyecto a su proyecto en Claude ([#25](https://github.com/aguwo/Centro-de-Datos/pull/25))
- **v0.2.0** · Franja de objetivos en Productividad ([#24](https://github.com/aguwo/Centro-de-Datos/pull/24))

## v0.1 · El escritorio

Pasos 29 a 48, del 1 de noviembre de 2026 al 2 de noviembre de 2026.

- La carcasa: el escritorio infinito, la barra lateral y el dock.
- Hoy, el calendario en un cajón y los post-its del Inbox.
- Productividad y la página Proyectos.
- Las ventanas como piezas, y cada apartado guarda cómo lo ordenaste.

- **v0.1.19** · Índice de Proyectos al costado, escondible + README al día ([#23](https://github.com/aguwo/Centro-de-Datos/pull/23))
- **v0.1.18** · Objetivos con sus números, sin hitos ([#21](https://github.com/aguwo/Centro-de-Datos/pull/21))
- **v0.1.17** · Áreas en tu orden, Todas al final ([#22](https://github.com/aguwo/Centro-de-Datos/pull/22))
- **v0.1.16** · Los ramos vuelven a Productividad ([#20](https://github.com/aguwo/Centro-de-Datos/pull/20))
- **v0.1.15** · El escritorio infinito sin barra de secciones ([#19](https://github.com/aguwo/Centro-de-Datos/pull/19))
- **v0.1.14** · Barra lateral en el computador y navegación propia del escritorio ([#18](https://github.com/aguwo/Centro-de-Datos/pull/18))
- **v0.1.13** · Proyectos muestra solo proyectos ([#17](https://github.com/aguwo/Centro-de-Datos/pull/17))
- **v0.1.12** · Los ramos se terminan (estado de los tópicos) ([#16](https://github.com/aguwo/Centro-de-Datos/pull/16))
- **v0.1.11** · La página Proyectos ([#15](https://github.com/aguwo/Centro-de-Datos/pull/15))
- **v0.1.10** · La disposición de cada apartado, guardada por persona ([#14](https://github.com/aguwo/Centro-de-Datos/pull/14))
- **v0.1.9** · Las ventanas como widgets ([#13](https://github.com/aguwo/Centro-de-Datos/pull/13))
- **v0.1.8** · Áreas como chips en Productividad ([#12](https://github.com/aguwo/Centro-de-Datos/pull/12))
- **v0.1.7** · Mejoras de Productividad ([#11](https://github.com/aguwo/Centro-de-Datos/pull/11))
- **v0.1.6** · Productividad ([#10](https://github.com/aguwo/Centro-de-Datos/pull/10))
- **v0.1.5** · Post-its del Inbox ([#9](https://github.com/aguwo/Centro-de-Datos/pull/9))
- **v0.1.4** · Calendario en un cajón ([#8](https://github.com/aguwo/Centro-de-Datos/pull/8))
- **v0.1.3** · El escritorio movible y «+ Nuevo» según dónde estás ([#7](https://github.com/aguwo/Centro-de-Datos/pull/7))
- **v0.1.2** · Apartado Hoy ([#3](https://github.com/aguwo/Centro-de-Datos/pull/3))
- **v0.1.1** · Arreglo: volver a entrar con el enlace del correo ([#6](https://github.com/aguwo/Centro-de-Datos/pull/6))
- **v0.1.0** · La carcasa del escritorio ([#2](https://github.com/aguwo/Centro-de-Datos/pull/2))

## v0.0 · La base y el agente

Pasos 1 a 28, el 1 de noviembre de 2026.

- La base en forma de grafo: tipos, nodos, conexiones y registros, con seguridad por usuario.
- El agente MCP para que Claude use tus datos, con su pantalla de permiso.
- La primera web: el mapa del grafo, crear y editar.
- El importador de Notion.

- **v0.0.27** · Inicio por tarjetas y web en tiempo real
- **v0.0.26** · GitHub publica el agente solo
- **v0.0.25** · Cada propiedad con su clave exacta
- **v0.0.24** · Control total del agente sobre tus datos
- **v0.0.23** · El agente anota y consulta registros
- **v0.0.22** · Jerarquía en la base y web separada en archivos
- **v0.0.21** · Subcajas generales con una lista de reglas
- **v0.0.20** · Caja de Evaluaciones dentro de cada ramo
- **v0.0.19** · Importador del resto de Notion
- **v0.0.18** · Tipos nuevos y tabla de registros
- **v0.0.17** · Inicio con captura rápida, hoy, próximos días, Inbox y proyectos
- **v0.0.16** · Cajas dentro de cajas en el mapa
- **v0.0.15** · Ordenar el mapa
- **v0.0.14** · Importador: SQL sin tablas temporales para el SQL Editor de Supabase
- **v0.0.13** · Importador de Notion
- **v0.0.12** · Crear, editar y archivar nodos desde la web
- **v0.0.11** · Panel de detalle y navegación por vecinos
- **v0.0.10** · README: URL de GitHub Pages con mayúsculas
- **v0.0.9** · Web con el mapa del grafo
- **v0.0.8** · Agregar publishable key de Supabase
- **v0.0.7** · Pantalla de permiso OAuth para conectar Claude
- **v0.0.6** · Servidor MCP con 7 herramientas
- **v0.0.5** · Seguridad por usuario (RLS) y pruebas
- **v0.0.4** · Conexiones y función vecinos()
- **v0.0.3** · Tabla de nodos
- **v0.0.2** · Simplificar tipos de productividad (9 a 8, estados comunes)
- **v0.0.1** · Plantillas de los 9 tipos de productividad
- **v0.0.0** · Tabla de tipos
