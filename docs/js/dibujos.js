// Íconos y portadas ilustradas (paso 52). Son dibujos SVG escritos aquí mismo: no dependen de imágenes de afuera
// y toman el color del texto que los rodea (currentColor), así un mismo dibujo sirve para cualquier ramo o proyecto.
// Paso 100: los íconos son rellenos y redondeados, de Fluent UI System Icons de Microsoft (licencia MIT, abajo).
// Es la única fuente de íconos de la web: la barra, el tiempo y todo lo demás los piden por su nombre.
//   icono(nombre)          un ícono relleno de 24×24, ej. icono("reloj")
//   portada(tema, color, clase, foto)  una franja con el dibujo de un tema, teñida con ese color, y su ícono encima;
//                          con foto (el enlace a una imagen), la foto en vez del dibujo; con la clase "lisa", solo el color
//   elegir(texto, reglas)  el primer nombre cuya palabra clave aparece en el texto (para adivinar tema o tipo)
//   progreso(fraccion, marca, nombre)  una barra delgada de avance de 0 a 1 y, si se da, una rayita en la marca (ej. el mínimo)
//   anillo(fraccion, texto)     un anillo de avance de 0 a 1 con un texto al medio (ej. "54%")
//   pastilla(nombre, texto)     una píldora con un ícono y un texto, para resúmenes y avisos
//   moverConSuavidad(caja, cambiar)  hace el cambio y lo que tiene data-id viaja de su lugar viejo al nuevo
//   deslizarDentro(caja, cambiar)    lo mismo para una lista: viajan sin salirse de la caja (paso 253)
//   resorte(x, vel, meta, rigidez, dt)  un paso de un resorte suave: dónde queda x y con qué velocidad (paso 92)
//   conResorte(dibujar)    mueve unos números hacia sus metas con resortes y dibuja cada cuadro (paso 98)
//   curvaDeResorte(rigidez)  el mismo resorte como curva de CSS, para las transiciones (paso 98)
// Agregar uno = copiar el dibujo «_24_filled» de Fluent (github.com/microsoft/fluentui-system-icons) a ICONOS
// (y, si es un tema con dibujo, agregarlo a DIBUJOS).
// Íconos: Fluent UI System Icons, © Microsoft Corporation, licencia MIT (se pueden usar y cambiar dejando este aviso).
import { el } from "./base.js";

const ICONOS = {
  // los apartados de la barra
  escritorio: '<path d="M6.75 22a.75.75 0 0 1-.1-1.5H8.5V18H4.25c-1.2 0-2.17-.92-2.24-2.1L2 15.76V5.25c0-1.2.93-2.17 2.1-2.24L4.25 3h15.5c1.19 0 2.16.93 2.24 2.1v10.65c0 1.2-.92 2.17-2.09 2.25h-4.4v2.5h1.75a.75.75 0 0 1 .1 1.5H6.75M14 18h-4v2.5h4z"/>',
  // paso 123: Martita, su ojo: la pupila y el anillo de luces del iris (las luces se encienden por turno, estilos.css)
  martita: '<circle cx="12" cy="12" r="3.6"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle class="luz" style="--i:${i}" cx="${(12 + 8.3 * Math.cos(i * Math.PI / 4 - Math.PI / 2)).toFixed(2)}" cy="${(12 + 8.3 * Math.sin(i * Math.PI / 4 - Math.PI / 2)).toFixed(2)}" r="1.7"/>`).join(""),
  carpeta: '<path d="M13.82 6.5h5.93a2.25 2.25 0 0 1 2.24 2.1l.01.15v9a2.25 2.25 0 0 1-2.1 2.24l-.15.01H4.25a2.25 2.25 0 0 1-2.24-2.1L2 17.75V10.5h6.4c.53 0 1.04-.19 1.44-.52l.15-.14zM8.2 4c.47 0 .92.15 1.29.42l.15.12 2.13 1.77-2.4 2.4-.1.08a.75.75 0 0 1-.38.16L8.79 9H2V6.25a2.25 2.25 0 0 1 2.1-2.24L4.25 4z"/>', // paso 101: Archivos
  semana: '<path d="M17.75 3C19.55 3 21 4.46 21 6.25v11.5c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V6.25C3 4.45 4.46 3 6.25 3zm-10 10.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m4.25 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m-4.25-5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m4.25 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m4.25 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5"/>',
  resumen: '<path d="M8.75 13C9.99 13 11 14 11 15.25v3.5C11 19.99 10 21 8.75 21h-3.5C4.01 21 3 20 3 18.75v-3.5C3 14.01 4 13 5.25 13zm10 0c1.24 0 2.25 1 2.25 2.25v3.5c0 1.24-1 2.25-2.25 2.25h-3.5C14.01 21 13 20 13 18.75v-3.5c0-1.24 1-2.25 2.25-2.25zm-10-10C9.99 3 11 4 11 5.25v3.5C11 9.99 10 11 8.75 11h-3.5C4.01 11 3 10 3 8.75v-3.5C3 4.01 4 3 5.25 3zm10 0C19.99 3 21 4 21 5.25v3.5C21 9.99 20 11 18.75 11h-3.5C14.01 11 13 10 13 8.75v-3.5C13 4.01 14 3 15.25 3z"/>',
  salud: '<path d="M12.82 5.58 12 6.4l-.82-.82a5.38 5.38 0 0 0-8.93 5.44L2.5 11h3.24l1.43-3a1.75 1.75 0 0 1 3.15-.03l1.95 3.91 1.56-2.15a1.75 1.75 0 0 1 2.74-.13l1.22 1.4h3.71q.13 0 .25.02a5.37 5.37 0 0 0-8.93-5.44m-1.35 15.5L4.89 14.5h1.96c.68 0 1.3-.39 1.58-1l.36-.76 1.64 3.3a1.75 1.75 0 0 0 2.99.23l1.96-2.71.3.34c.34.38.82.6 1.32.6h2.11l-6.58 6.58c-.3.29-.77.29-1.06 0M8.74 8c.29 0 .55.16.68.41l2.7 5.4 2.52-3.5a.75.75 0 0 1 1.17-.05L17.34 12h3.91a.75.75 0 0 1 0 1.5H17a.8.8 0 0 1-.56-.26l-1.13-1.29-2.7 3.74a.75.75 0 0 1-1.28-.1l-2.56-5.13-1.23 2.61a.8.8 0 0 1-.68.43H2.75a.75.75 0 0 1 0-1.5h3.63l1.7-3.57A.8.8 0 0 1 8.73 8"/>',
  ajustes: '<path d="M12.01 2.25q1.11.01 2.18.25c.32.07.55.33.59.65l.17 1.53a1.38 1.38 0 0 0 1.92 1.11l1.4-.61c.3-.13.64-.06.85.17a10 10 0 0 1 2.2 3.8c.1.3 0 .63-.26.82l-1.25.92a1.38 1.38 0 0 0 0 2.22l1.25.92c.26.19.36.52.27.82a10 10 0 0 1-2.2 3.8.75.75 0 0 1-.85.17l-1.4-.62a1.38 1.38 0 0 0-1.93 1.12l-.17 1.52a.75.75 0 0 1-.58.65 9.5 9.5 0 0 1-4.4 0 .75.75 0 0 1-.57-.65l-.17-1.52a1.38 1.38 0 0 0-1.93-1.11l-1.4.62a.75.75 0 0 1-.85-.18 10 10 0 0 1-2.2-3.8c-.1-.3 0-.63.26-.82l1.25-.92a1.38 1.38 0 0 0 0-2.22l-1.24-.92a.75.75 0 0 1-.28-.82 10 10 0 0 1 2.2-3.8c.23-.23.57-.3.86-.17l1.4.62c.4.17.86.15 1.25-.08.38-.22.63-.6.68-1.04l.17-1.53a.75.75 0 0 1 .58-.65q1.08-.24 2.2-.25M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"/>',
  // temas (uno por ramo o proyecto)
  chip: '<path d="M15.25 2c.38 0 .7.28.74.65l.01.1v2.33A3.8 3.8 0 0 1 18.93 8h2.32a.75.75 0 0 1 .1 1.5H19v1.75h2.25c.38 0 .7.29.74.65l.01.1c0 .38-.28.7-.65.75H19v1.75h2.25c.38 0 .7.29.74.65l.01.1c0 .38-.28.7-.65.75h-2.43A3.8 3.8 0 0 1 16 18.92v2.33a.75.75 0 0 1-1.5.1V19h-1.75v2.25c0 .38-.28.7-.65.74L12 22a.75.75 0 0 1-.74-.65l-.01-.1V19H9.5v2.25c0 .38-.28.7-.65.74l-.1.01a.75.75 0 0 1-.74-.65l-.01-.1v-2.32A3.8 3.8 0 0 1 5.08 16H2.75a.75.75 0 0 1-.1-1.5H5v-1.75H2.75a.75.75 0 0 1-.74-.65L2 12c0-.38.28-.7.65-.74l.1-.01H5V9.5H2.75a.75.75 0 0 1-.74-.65L2 8.75c0-.38.28-.7.65-.74l.1-.01h2.33A3.8 3.8 0 0 1 8 5.07V2.75a.75.75 0 0 1 1.5-.1V5h1.75V2.75c0-.38.28-.7.65-.74L12 2c.38 0 .7.28.74.65l.01.1V5h1.75V2.75c0-.35.23-.64.55-.72l.1-.02zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6m0 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"/>',
  base: '<path d="M12 10c4.42 0 8-1.8 8-4s-3.58-4-8-4-8 1.8-8 4 3.58 4 8 4m6.33.17q.9-.45 1.67-1.12V18c0 2.2-3.58 4-8 4s-8-1.8-8-4V9.05q.77.68 1.67 1.12c1.7.85 3.94 1.33 6.33 1.33s4.63-.48 6.33-1.33"/>',
  hoja: '<path d="M3.7 2C2.78 2 2 2.76 2 3.7V8a6 6 0 0 0 5 5.92 8 8 0 0 1 1.4-4.45L6.23 7.28a.75.75 0 0 1 1.06-1.06l2.1 2.1A8 8 0 0 1 13.7 6.1 6 6 0 0 0 8 2zm5.85 16.39-2.33 2.33a.75.75 0 1 0 1.06 1.06l2.33-2.33A7 7 0 0 0 22 14V8.75C22 7.78 21.22 7 20.25 7H15a7 7 0 0 0-5.45 11.39m6.23-4.1-4.1 4.09q-.6-.45-1.06-1.06l4.1-4.1a.75.75 0 0 1 1.06 1.06"/>',
  dialogo: '<path d="M12 2a10 10 0 1 1-4.64 18.86l-4.3 1.12a.85.85 0 0 1-1.03-1.04l1.11-4.29A10 10 0 0 1 12 2m1.25 11h-4.6a.75.75 0 0 0 0 1.5h4.7a.75.75 0 0 0 0-1.5zm2-3.5h-6.6a.75.75 0 0 0 0 1.5h6.7a.75.75 0 0 0 0-1.5z"/>',
  red: '<path d="M8 5.75a3.75 3.75 0 1 1 4.5 3.68v2.07h3.25c1.24 0 2.25 1 2.25 2.25v.82a3.75 3.75 0 1 1-1.5 0v-.82a.75.75 0 0 0-.75-.75h-8a.75.75 0 0 0-.75.75v.82a3.75 3.75 0 1 1-1.5 0v-.82c0-1.24 1-2.25 2.25-2.25H11V9.43a3.75 3.75 0 0 1-3-3.68"/>',
  libro: '<path d="M4 4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h6c.77 0 1.47-.29 2-.76.53.47 1.23.76 2 .76h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-6c-.77 0-1.47.29-2 .76A3 3 0 0 0 10 4zm7 3v10a1 1 0 0 1-1 1H4V6h6a1 1 0 0 1 1 1m2 10V7a1 1 0 0 1 1-1h6v12h-6a1 1 0 0 1-1-1"/>',
  web: '<path d="M3 6.25C3 4.45 4.46 3 6.25 3h11.5C19.55 3 21 4.46 21 6.25v11.5c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75zm1.5 11.5c0 .97.78 1.75 1.75 1.75h11.5c.97 0 1.75-.78 1.75-1.75V8.5h-15z"/>',
  bloques: '<path d="M13.4 2.51a3.8 3.8 0 0 0-2.8 0L3.1 5.55c-.67.27-1.1.91-1.1 1.62v9.66c0 .7.43 1.35 1.1 1.62l7.5 3.04c.9.36 1.9.36 2.8 0l7.5-3.04c.67-.27 1.1-.91 1.1-1.62V7.17c0-.71-.43-1.35-1.1-1.62zM6.06 7.98a.75.75 0 0 1 .97-.43L12 9.44l4.98-1.9a.75.75 0 1 1 .54 1.41l-4.77 1.8v5.5a.75.75 0 1 1-1.5 0v-5.5l-4.77-1.8a.75.75 0 0 1-.43-.97"/>',
  // tipos de evaluación
  certamen: '<path d="M15.9 3.05a3.58 3.58 0 1 1 5.05 5.06l-.89.9L15 3.93zM13.93 5l-10 10c-.4.4-.7.92-.82 1.48l-1.1 4.6a.75.75 0 0 0 .9.9l4.6-1.1A3 3 0 0 0 9 20.07l10-10z"/>',
  lab: '<path d="M9 4.5v6.24q0 .57-.27 1.07L7.53 14h8.93l-1.19-2.19q-.27-.5-.27-1.07V4.5h1A.75.75 0 0 0 16 3H8a.75.75 0 0 0 0 1.5zm8.27 11H6.73l-1.59 2.91A1.75 1.75 0 0 0 6.68 21h10.64a1.75 1.75 0 0 0 1.54-2.59z"/>',
  test: '<path d="M6.25 3A3.25 3.25 0 0 0 3 6.25v11.5C3 19.55 4.46 21 6.25 21h11.5c1.8 0 3.25-1.46 3.25-3.25V6.25C21 4.45 19.54 3 17.75 3zm11.03 6.28-6.75 6.75c-.3.29-.77.29-1.06 0l-2.75-2.75a.75.75 0 0 1 1.06-1.06L10 14.44l6.22-6.22a.75.75 0 1 1 1.06 1.06"/>',
  oral: '<path d="M18.25 11c.38 0 .7.28.74.65l.01.1v.5a6.75 6.75 0 0 1-6.25 6.73v2.27a.75.75 0 0 1-1.5.1v-2.37A6.75 6.75 0 0 1 5 12.48v-.73a.75.75 0 0 1 1.5-.1v.6a5.25 5.25 0 0 0 5.03 5.25h.72a5.25 5.25 0 0 0 5.25-5.03v-.72c0-.41.34-.75.75-.75M12 2a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4"/>',
  imagen: '<path d="m11.56 13.65-.09.07-6.92 6.8q.76.47 1.7.48h11.5q.94-.02 1.7-.48l-6.92-6.8-.1-.08a.75.75 0 0 0-.87 0M21 6.25C21 4.45 19.54 3 17.75 3H6.25A3.25 3.25 0 0 0 3 6.25v11.5q.01.96.49 1.7l6.93-6.8.14-.13c.83-.7 2.05-.7 2.89.01l.13.12 6.93 6.8q.48-.75.49-1.7zm-5.75 4.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4"/>',
  proyecto: '<path d="M2 8V6.25C2 4.45 3.46 3 5.25 3h2.88c.6 0 1.17.24 1.59.66l1.53 1.53-2.6 2.59a.8.8 0 0 1-.52.22zm0 1.5v8.25C2 19.55 3.46 21 5.25 21h13.5c1.8 0 3.25-1.46 3.25-3.25v-9c0-1.8-1.46-3.25-3.25-3.25h-5.69L9.72 8.84c-.42.42-1 .66-1.6.66z"/>',
  examen: '<path d="M5 17.75v-3.77l4.06 2.66a5.4 5.4 0 0 0 5.88 0L19 13.98v3.77q0 .25-.15.45l-.01.02-.02.01v.02a3 3 0 0 1-.41.43q-.42.42-1.25.96A9.7 9.7 0 0 1 12 21a9.7 9.7 0 0 1-5.16-1.36 7 7 0 0 1-1.68-1.42v-.01a1 1 0 0 1-.16-.46m17.16-7.62-8.04 5.25a3.9 3.9 0 0 1-4.24 0L3 10.88v5.37a.75.75 0 0 1-1.5 0V10q0-.13.04-.25a.75.75 0 0 1 .3-.88L9.92 3.7a3.9 3.9 0 0 1 4.18 0l8.06 5.17a.75.75 0 0 1 .01 1.26"/>',
  trabajo: '<path d="M12 8V2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10h-6a2 2 0 0 1-2-2m-3.75 3.5h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5m0 2.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5m0 2.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5m5.25-9V2.5l6 6H14a.5.5 0 0 1-.5-.5"/>',
  // lo demás
  persona: '<path d="M17.75 14C19 14 20 15 20 16.25v.92q-.01.88-.5 1.6Q17.13 22 12 22q-5.15 0-7.49-3.24a2.8 2.8 0 0 1-.5-1.6v-.91C4 15 5 14 6.24 14zM12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10"/>',
  reloj: '<path d="M15.25 13.5h-4a.75.75 0 0 1-.75-.75v-6a.75.75 0 0 1 1.5 0V12h3.25a.75.75 0 0 1 0 1.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20"/>',
  calendario: '<path d="M21 8.5v9.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V8.5zM7.25 15a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5M12 15a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m-4.75-4.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m4.75 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m4.75 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m1-7.5C19.55 3 21 4.46 21 6.25V7H3v-.75C3 4.45 4.46 3 6.25 3z"/>',
  objetivo: '<path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4m-6-2a6 6 0 1 1 12 0 6 6 0 0 1-12 0m6-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M2 12a10 10 0 1 1 20 0 10 10 0 0 1-20 0m10-8a8 8 0 1 0 0 16 8 8 0 0 0 0-16"/>',
  alerta: '<path d="M9.14 3.7a3.25 3.25 0 0 1 5.72 0l6.74 12.5a3.25 3.25 0 0 1-2.86 4.8H5.25a3.25 3.25 0 0 1-2.86-4.8zM12 15a1 1 0 1 0 0 2 1 1 0 0 0 0-2m0-7.5a.75.75 0 0 0-.75.75v4.5a.75.75 0 0 0 1.5 0v-4.5A.75.75 0 0 0 12 7.5"/>',
  estrella: '<path d="M10.79 3.1c.5-1 1.92-1 2.42 0l2.36 4.78 5.27.77c1.1.16 1.55 1.52.75 2.3l-3.82 3.72.9 5.25a1.35 1.35 0 0 1-1.96 1.42L12 18.86l-4.72 2.48a1.35 1.35 0 0 1-1.96-1.42l.9-5.25-3.81-3.72c-.8-.78-.36-2.14.75-2.3l5.27-.77z"/>',
  idea: '<path d="m15.54 19-.3 1.26a2.25 2.25 0 0 1-2.01 1.73l-.17.01h-2.12c-.99 0-1.85-.65-2.14-1.58l-.05-.16L8.46 19zM12 2c4 0 7.25 3.25 7.25 7.25q-.01 3.22-2.77 5.84a.3.3 0 0 0-.07.13l-.52 2.28H8.1l-.52-2.28a.3.3 0 0 0-.07-.13q-2.76-2.63-2.77-5.84C4.75 5.25 8 2 12 2"/>',
  si: '<path d="m8.5 16.59-3.8-3.8a1 1 0 0 0-1.4 1.42l4.5 4.5a1 1 0 0 0 1.4 0l11-11a1 1 0 0 0-1.4-1.42z"/>',
  // paso 141: escuchar a Martita (altavoz) y detenerla
  altavoz: '<path d="M15 4.25v15.5a1.25 1.25 0 0 1-2.08.93l-4.5-4a.8.8 0 0 0-.49-.18H4.25C3.01 16.5 2 15.49 2 14.25v-4.5C2 8.5 3 7.5 4.25 7.5h3.68q.28 0 .5-.19l4.49-4c.8-.71 2.08-.14 2.08.94m4 1.65a.75.75 0 0 1 1.04.15 10 10 0 0 1 0 11.9.75.75 0 0 1-1.2-.9 8.5 8.5 0 0 0 0-10.1.75.75 0 0 1 .15-1.05m-1.86 2.47a.75.75 0 0 1 1.02.3 7 7 0 0 1 0 6.66.75.75 0 0 1-1.32-.72 5.5 5.5 0 0 0 0-5.22.75.75 0 0 1 .3-1.02"/>',
  microfono: '<path d="M12 2a4 4 0 0 1 4 4v5a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4m-7 8a1 1 0 0 1 1 1 6 6 0 0 0 12 0 1 1 0 1 1 2 0 8 8 0 0 1-7 7.94V21a1 1 0 1 1-2 0v-2.06A8 8 0 0 1 4 11a1 1 0 0 1 1-1"/>', // paso 286
  "microfono-no": '<path d="M3.3 2.3a1 1 0 0 1 1.4 0l17 17a1 1 0 0 1-1.4 1.4l-3.4-3.4A8 8 0 0 1 13 18.94V21a1 1 0 1 1-2 0v-2.06A8 8 0 0 1 4 11a1 1 0 1 1 2 0 6 6 0 0 0 9.47 4.9l-1.45-1.46A4 4 0 0 1 8 11V9.4L3.3 3.7a1 1 0 0 1 0-1.4M12 2a4 4 0 0 1 4 4v5q0 .31-.05.6L8.3 3.96A4 4 0 0 1 12 2m7 8a1 1 0 0 1 1 1 8 8 0 0 1-.7 3.27l-1.56-1.55Q18 11.9 18 11a1 1 0 0 1 1-1"/>',
  detener: '<path d="M4.75 3C3.78 3 3 3.78 3 4.75v14.5c0 .97.78 1.75 1.75 1.75h14.5c.97 0 1.75-.78 1.75-1.75V4.75C21 3.78 20.22 3 19.25 3z"/>',
  flecha: '<path d="M13.7 4.28a1 1 0 1 0-1.4 1.43L17.67 11H4a1 1 0 1 0 0 2h13.66l-5.36 5.28a1 1 0 0 0 1.4 1.43l6.93-6.82c.5-.5.5-1.3 0-1.78z"/>',
  no: '<path d="m4.21 4.39.08-.1a1 1 0 0 1 1.32-.08l.1.08L12 10.6l6.3-6.3a1 1 0 1 1 1.4 1.42L13.43 12l6.29 6.3a1 1 0 0 1 .08 1.31l-.08.1a1 1 0 0 1-1.32.08l-.1-.08L12 13.4l-6.3 6.3a1 1 0 0 1-1.4-1.42L10.58 12l-6.3-6.3a1 1 0 0 1-.08-1.31l.08-.1z"/>',
  candado: '<path d="M12 2a4 4 0 0 1 4 4v2h1.75A2.25 2.25 0 0 1 20 10.25v9.5A2.25 2.25 0 0 1 17.75 22H6.25A2.25 2.25 0 0 1 4 19.75v-9.5A2.25 2.25 0 0 1 6.25 8H8V6a4 4 0 0 1 4-4m0 11.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M12 4a2 2 0 0 0-2 2v2h4V6a2 2 0 0 0-2-2"/>', // paso 137b: lo protegido
  ojo: '<path d="M12 9a4 4 0 1 1 0 8 4 4 0 0 1 0-8m0-3.5a10 10 0 0 1 9.7 7.56.75.75 0 1 1-1.45.37 8.5 8.5 0 0 0-16.5 0 .75.75 0 0 1-1.45-.36A10 10 0 0 1 12 5.5"/>',
  // salud (paso 63): hábitos, comida y macros
  balanza: '<path d="M3.75 3a.75.75 0 0 0 0 1.5h1.04l-2.73 6.72a1 1 0 0 0-.06.28 3.5 3.5 0 1 0 7 0q0-.15-.06-.28L6.21 4.5h5.04v12h-4a2.25 2.25 0 0 0 0 4.5h9.5a2.25 2.25 0 0 0 0-4.5h-4v-12h5.04l-2.73 6.72a1 1 0 0 0-.06.28 3.5 3.5 0 1 0 7 0q0-.15-.06-.28L19.21 4.5h1.04a.75.75 0 0 0 0-1.5zM5.5 6.74l1.63 4.01H3.87zm11.37 4.01 1.63-4.01 1.63 4.01z"/>',
  fuego: '<path d="M6.16 9.32zl-.01.02-.13.1q-.11.1-.3.3c-.24.24-.55.62-.83 1.12a7 7 0 0 0-.8 4.55c.27 2 1.1 3.67 2.53 4.83C8.02 21.4 9.94 22 12.25 22c2.39 0 4.3-.9 5.55-2.43a8.4 8.4 0 0 0 1.68-5.86c-.13-2.18-1.31-3.83-2.36-5.29l-.3-.42C15.68 6.4 14.78 4.9 15 2.83a.75.75 0 0 0-.75-.83q-.59.02-1.24.3-.67.27-1.37.8a7 7 0 0 0-2.35 3.15c-.49 1.4-.24 2.74.12 3.71.24.64-.02 1.27-.4 1.46a.7.7 0 0 1-.93-.31l-.81-1.54a.75.75 0 0 0-1.11-.25"/>',
  carne: '<path d="M22 8a6 6 0 0 0-11.9-1.1 15 15 0 0 1-1.36 3.3l-2.52 2.52a.75.75 0 0 0 .28 1.24L4.46 16a2.5 2.5 0 0 0-1.42 4.53q.25.18.43.43A2.5 2.5 0 0 0 8 19.53l2.04-2.04a.75.75 0 0 0 1.24.29l2.52-2.52c.48-.29 1.48-.8 3.32-1.36A6 6 0 0 0 22 8M8.58 14H10v1.41l-3.12 3.12c-.29.3-.38.67-.38.97a1 1 0 0 1-1.81.58q-.33-.45-.77-.77a1 1 0 0 1 .58-1.81c.3 0 .67-.09.96-.38z"/>',
  grano: '<path d="M12.61 2.29a.93.93 0 0 0-1.22 0A7.2 7.2 0 0 0 8.9 7.57q.01.3.28.45a9 9 0 0 1 2.4 1.83c.23.24.62.24.84 0q.3-.36.7-.69a9 9 0 0 1 1.7-1.14.5.5 0 0 0 .28-.45 7.2 7.2 0 0 0-2.49-5.28m-.6 15.75a8.2 8.2 0 0 1 8.16-4.06c.49.07.85.5.81 1A7.6 7.6 0 0 1 13.41 22H10.6a7.6 7.6 0 0 1-7.57-7.01.94.94 0 0 1 .81-1A8.2 8.2 0 0 1 12 18.03m7.64-5.11a10 10 0 0 0-5.13 1.16 9 9 0 0 0-2.32 1.78c-.1.11-.3.11-.4 0a9 9 0 0 0-2.32-1.78 10 10 0 0 0-5.11-1.16 9 9 0 0 1-1.35-3.8.96.96 0 0 1 .87-1.04c2.46-.2 4.5.28 6.35 1.84.82.7 1.38 1.54 1.76 2.26.38-.72.94-1.56 1.77-2.26 1.84-1.56 3.9-2.04 6.35-1.84.53.04.93.5.88 1.04a9 9 0 0 1-1.35 3.8"/>',
  gota: '<path d="M11.47 2.22c.3-.3.77-.3 1.06 0 .4.4 2 2.13 3.5 4.36C17.5 8.78 19 11.63 19 14.25c0 2.52-.75 4.48-2.04 5.8A6.8 6.8 0 0 1 12 22a6.8 6.8 0 0 1-4.96-1.94C5.74 18.73 5 16.77 5 14.25c0-2.62 1.5-5.46 2.97-7.67 1.5-2.23 3.1-3.96 3.5-4.36"/>',
  plato: '<path d="M12 2a5.5 5.5 0 0 0-5.14 3.53A13 13 0 0 0 3.56 5h-.84a.75.75 0 0 0-.71.7v.86c.02.51.08 1.23.22 2.03.14.74.35 1.57.7 2.4h-.18a.75.75 0 0 0-.75.75V12a10 10 0 0 0 .46 3h19.08a10 10 0 0 0 .46-3v-.25a.75.75 0 0 0-.75-.75H21v-.12a4.9 4.9 0 0 0-3.67-4.73A5.5 5.5 0 0 0 12 2m0 1.5a4 4 0 0 1 3.72 2.52 4.9 4.9 0 0 0-4.03 2.82 7.6 7.6 0 0 0-3.42-2.8A4 4 0 0 1 12 3.5m7.5 7.38V11h-6.73l-.02-.05v-.07a3.37 3.37 0 1 1 6.75 0m-9.78-2.1c.64.65 1.1 1.42 1.44 2.22h-2.1L7.28 9.22a.75.75 0 1 0-1.06 1.06l.72.72H4.57c-.44-.88-.7-1.81-.86-2.67-.13-.72-.18-1.36-.2-1.82.46.02 1.1.07 1.82.2 1.46.27 3.16.85 4.39 2.07M3.07 16.5a10 10 0 0 0 17.86 0zm9.68-5.55.02.05Z"/>',
  pildora: '<path d="M13.3 3.53a5.07 5.07 0 1 1 7.17 7.17l-9.77 9.77a5.07 5.07 0 0 1-7.18-7.17zm6.11 1.06a3.57 3.57 0 0 0-5.05 0L10 8.94 15.05 14l4.36-4.36a3.57 3.57 0 0 0 0-5.05m-8.6 13.69a.75.75 0 0 0-1.06-1.06L8.3 18.66a1.5 1.5 0 0 1-2.1.02l-.02-.02a.75.75 0 1 0-1.04 1.08l.02.02a3 3 0 0 0 4.2-.04z"/>',
  caja: '<path d="M13.4 2.51a3.8 3.8 0 0 0-2.8 0l-2.2.9L18 7.12l3.37-1.3q-.21-.17-.46-.28zM22 7.2l-9.25 3.58v10.92q.33-.07.66-.2l7.5-3.04c.66-.27 1.09-.91 1.09-1.62zM11.25 21.7V10.77L2 7.19v9.64c0 .71.43 1.35 1.1 1.62l7.5 3.04q.31.13.65.2M2.63 5.83 12 9.45l3.92-1.52-9.55-3.7L3.1 5.54q-.25.1-.46.28"/>',
  lista: '<path d="M6.7 3.3a1 1 0 0 0-1.4 0L4 4.58l-.3-.3a1 1 0 0 0-1.4 1.42l1 1a1 1 0 0 0 1.4 0l2-2a1 1 0 0 0 0-1.42M21 17H9.88a1 1 0 0 0 .12 2h11l.12-.01a1 1 0 0 0-.12-2m0-6H9.88a1 1 0 0 0 .12 2h11.12a1 1 0 0 0-.12-2m0-6H9.88A1 1 0 0 0 10 7h11.12A1 1 0 0 0 21 5M6.7 16.3a1 1 0 0 0-1.4 0L4 17.58l-.3-.3a1 1 0 0 0-1.4 1.42l1 1a1 1 0 0 0 1.4 0l2-2a1 1 0 0 0 0-1.42M5.3 9.8a1 1 0 0 1 1.4 1.4l-2 2a1 1 0 0 1-1.4 0l-1-1a1 1 0 1 1 1.4-1.4l.3.29z"/>',
  loto: '<path d="M8.67 15.73q.37.27.83.27a1.4 1.4 0 0 0 1.33-.88l.61-1.86a2.9 2.9 0 0 1 1.82-1.81l1.78-.58a1.44 1.44 0 0 0-.06-2.74l-1.75-.57a2.9 2.9 0 0 1-1.82-1.82l-.58-1.78a1.45 1.45 0 0 0-2.73.02l-.59 1.8a2.9 2.9 0 0 1-1.77 1.78l-1.77.57a1.44 1.44 0 0 0 .01 2.73l1.76.57a2.9 2.9 0 0 1 1.82 1.83l.58 1.77q.15.44.53.7m7.66 5.05q-.29-.2-.4-.55l-.34-1a1.3 1.3 0 0 0-.82-.83l-.99-.32A1.15 1.15 0 0 1 13 17a1.1 1.1 0 0 1 .77-1.08l1-.33a1.3 1.3 0 0 0 .8-.82l.33-.99a1.14 1.14 0 0 1 2.16-.02l.33 1.01a1.3 1.3 0 0 0 .82.82l.99.32a1.14 1.14 0 0 1 .04 2.17l-1.01.33a1.3 1.3 0 0 0-.82.82l-.32.99a1.14 1.14 0 0 1-1.76.56"/>',
  sol: '<path d="M12 2c.41 0 .75.34.75.75v1.5a.75.75 0 0 1-1.5 0v-1.5c0-.41.34-.75.75-.75m5 10a5 5 0 1 1-10 0 5 5 0 0 1 10 0m4.25.75a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5zM12 19c.41 0 .75.34.75.75v1.5a.75.75 0 0 1-1.5 0v-1.5c0-.41.34-.75.75-.75m-7.75-6.25a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5zm-.03-8.53c.3-.3.77-.3 1.06 0l1.5 1.5a.75.75 0 0 1-1.06 1.06l-1.5-1.5a.75.75 0 0 1 0-1.06m1.06 15.56a.75.75 0 1 1-1.06-1.06l1.5-1.5a.75.75 0 1 1 1.06 1.06zm14.5-15.56a.75.75 0 0 0-1.06 0l-1.5 1.5a.75.75 0 0 0 1.06 1.06l1.5-1.5c.3-.3.3-.77 0-1.06m-1.06 15.56a.75.75 0 1 0 1.06-1.06l-1.5-1.5a.75.75 0 1 0-1.06 1.06z"/>',
  luna: '<path d="M20.03 17a10 10 0 0 1-16.9.68.75.75 0 0 1 .36-1.13c3.77-1.35 5.79-2.91 6.96-5.15 1.23-2.35 1.55-4.93.69-8.46A.75.75 0 0 1 11.9 2 10 10 0 0 1 20.03 17"/>',
  pesa: '<path d="M17.34 3.52a2.45 2.45 0 0 0-3.7.28 2.97 2.97 0 0 0-2.62 5.03l1.24 1.24-1.13 1.13 1.69 1.69 1.13-1.13 1.24 1.25a2.97 2.97 0 0 0 5.03-2.63 2.46 2.46 0 0 0 .28-3.7l-.74-.73.65-.65a1.2 1.2 0 1 0-1.69-1.68l-.64.64zm.43 5.34c-.3.3-.77.3-1.06 0L15.14 7.3a.75.75 0 1 1 1.06-1.06l1.57 1.57c.29.3.29.77 0 1.06M4.62 11.02a2.97 2.97 0 0 1 4.2 0l4.19 4.18a2.97 2.97 0 0 1-2.63 5.02q-.1.16-.24.28c-.95.96-2.5.96-3.46 0l-.74-.74-.66.67a1.2 1.2 0 0 1-1.69-1.68l.67-.67-.74-.74a2.45 2.45 0 0 1 .28-3.7c-.16-.92.11-1.9.82-2.62m3.73 7.26c.3-.29.3-.77 0-1.06l-1.57-1.57a.75.75 0 1 0-1.06 1.06l1.57 1.57c.29.3.76.3 1.06 0"/>',
  taza: '<path d="M5.5 2.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14M4.82 8C3.82 8 3 8.82 3 9.82V14a8 8 0 0 0 15.42 3h1.33a3.25 3.25 0 0 0 0-6.5H19v-.68c0-1-.82-1.82-1.82-1.82zm14.93 7.5h-.89q.15-.73.14-1.5v-2h.75a1.75 1.75 0 1 1 0 3.5M8.75 2c.41 0 .75.34.75.75 0 .43.25.66.93 1.14l.06.04c.58.4 1.51 1.05 1.51 2.32a.75.75 0 0 1-1.5 0c0-.43-.25-.66-.93-1.14l-.06-.04C8.93 4.67 8 4.02 8 2.75c0-.41.34-.75.75-.75m4.75.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14"/>',
  manzana: '<path d="M5.47 3.42A5.2 5.2 0 0 0 6.9 7.3a5.1 5.1 0 0 0-3.66 4.22c-.33 2.35.15 4.75 1.37 6.8l.35.58.04.07 1.42 1.9a3.46 3.46 0 0 0 5.28.34.44.44 0 0 1 .62 0 3.46 3.46 0 0 0 5.28-.34l1.42-1.9.04-.07.35-.59a10.5 10.5 0 0 0 1.37-6.8 5.1 5.1 0 0 0-6.1-4.3l-1.9.4h-.01a9 9 0 0 1 .39-2.34c.29-.87.7-1.4 1.14-1.58a.75.75 0 1 0-.58-1.38c-1.05.44-1.65 1.48-1.98 2.48l-.05.15a5.2 5.2 0 0 0-4.92-2.8c-.7.04-1.25.59-1.29 1.28m2.93 7.81c-.35.07-.67.32-.87.78-.2.48-.27 1.18-.05 2.06a.75.75 0 0 1-1.46.36 4.7 4.7 0 0 1 .13-3A2.7 2.7 0 0 1 8.1 9.75a.75.75 0 1 1 .3 1.47"/>',
  corazon: '<path d="M12.82 5.58 12 6.4l-.82-.82a5.37 5.37 0 1 0-7.6 7.6l7.89 7.9c.3.29.77.29 1.06 0l7.9-7.9a5.38 5.38 0 1 0-7.61-7.6"/>',
  galleta: '<path d="M12 2q1.07 0 2.1.22c.59.13.8.84.38 1.27a2.5 2.5 0 0 0 1.2 4.2c.38.08.62.43.58.8l-.01.26a2.5 2.5 0 0 0 4.37 1.66.75.75 0 0 1 1.31.4q.07.6.07 1.19A10 10 0 1 1 12 2m3 14a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-7-1a1 1 0 1 0 0 2 1 1 0 0 0 0-2m4-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2M7 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/>',
  lupa: '<path d="M15.84 17.37a8 8 0 1 1 1.43-1.4l4.43 4.31a1 1 0 1 1-1.4 1.44zM17 11a6 6 0 1 0-12 0 6 6 0 0 0 12 0"/>',
  vaso: '<path d="M15.72 2.22a.75.75 0 0 1 1.06 1.06L15.56 4.5h2.2c.3 0 .59.2.7.5l1.25 3.5c.17.49-.2 1-.7 1h-1.05l-1.6 10.05A2.9 2.9 0 0 1 13.4 22h-2.8c-1.5 0-2.76-.99-2.97-2.44L6.05 9.5H5a.75.75 0 0 1-.7-1L5.53 5c.11-.3.4-.5.71-.5h7.19zM17.22 6H6.78l-.72 2h11.88z"/>',
  // finanzas (paso 83)
  billetera: '<path d="M3 5v12.75C3 19.55 4.46 21 6.25 21h12c1.8 0 3.25-1.46 3.25-3.25v-8.5A3.25 3.25 0 0 0 19 6.09v-.84C19 4.01 18 3 16.75 3H5.25c-1.16 0-2.11.88-2.24 2zm2.25 1a.75.75 0 0 1 0-1.5h11.5c.41 0 .75.34.75.75V6zm11 7h2a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5"/>',
  monedas: '<path d="M19 7c0 2.76-3.13 5-7 5S5 9.76 5 7s3.13-5 7-5 7 2.24 7 5m-.38 3.37C17.18 11.96 14.75 13 12 13s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 12c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63m0 5C17.18 16.96 14.75 18 12 18s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 17c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63"/>',
  repetir: '<path d="m14.71 2.29-.08-.08a1 1 0 0 0-1.33.08l-.08.09a1 1 0 0 0 .08 1.32L14.6 5H8.76a7 7 0 0 0-5.57 10.9 1 1 0 0 0 1.63-1.17l-.14-.22A5 5 0 0 1 9 7h5.6l-1.3 1.3-.08.08a1 1 0 0 0 1.5 1.33l3-3 .08-.1a1 1 0 0 0-.08-1.32zm6.08 5.77a1 1 0 0 0-1.62 1.18A5 5 0 0 1 15 16.99H9.41l1.3-1.3.08-.09a1 1 0 0 0 0-1.23l-.08-.09-.1-.08a1 1 0 0 0-1.23 0l-.09.08-3 3-.08.1a1 1 0 0 0 0 1.23l.08.09 3 3 .1.09a1 1 0 0 0 1.4-1.41l-.08-.09-1.3-1.3h5.83A7 7 0 0 0 20.8 8.05"/>',
  bus: '<path d="M10.75 5a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5zM4 5.75A3.75 3.75 0 0 1 7.75 2h8.5A3.75 3.75 0 0 1 20 5.75V9.5h1.23a.75.75 0 0 1 0 1.5H20v8.75c0 .97-.78 1.75-1.75 1.75h-1.5c-.97 0-1.75-.78-1.75-1.75V18.5H9v1.25c0 .97-.78 1.75-1.75 1.75h-1.5c-.97 0-1.75-.78-1.75-1.75V11H2.75a.75.75 0 0 1 0-1.5H4zM16.5 18.5v1.25q.02.23.25.25h1.5q.23-.02.25-.25V18.5zm-11 0v1.25c0 .14.11.25.25.25h1.5c.14 0 .25-.11.25-.25V18.5zm2.25-15c-1.24 0-2.25 1-2.25 2.25V12h13V5.75c0-1.24-1-2.25-2.25-2.25zM9 15a1 1 0 1 0-2 0 1 1 0 0 0 2 0m7 1a1 1 0 1 0 0-2 1 1 0 0 0 0 2"/>',
  control: '<path d="M15 5a7 7 0 0 1 .24 14H9a7 7 0 0 1-.24-14H15m-.25 7.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5M8 9c-.38 0-.7.28-.74.65l-.01.1v1.5h-1.5a.75.75 0 0 0-.1 1.5h1.6v1.5a.75.75 0 0 0 1.5.1v-1.6h1.5a.75.75 0 0 0 .1-1.5h-1.6v-1.5A.75.75 0 0 0 8 9m8.75 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5"/>',
  // Paso 110: la categoría Tópico (un tema cualquiera)
  etiqueta: '<path d="M19.75 2A2.25 2.25 0 0 1 22 4.25v5.46c0 .6-.24 1.17-.66 1.6l-8.83 8.84a3 3 0 0 1-4.24 0l-4.42-4.42a3 3 0 0 1 0-4.24l8.84-8.83A2.25 2.25 0 0 1 14.29 2zM17 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"/>',
  // Paso 108: cómo se ve una carpeta (archivos.js)
  secciones: '<path d="M5 3h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2m0 9h6a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2m10 0h4a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2"/>',
  mas: '<path d="M12 4a1 1 0 0 1 1 1v6h6a1 1 0 1 1 0 2h-6v6a1 1 0 1 1-2 0v-6H5a1 1 0 1 1 0-2h6V5a1 1 0 0 1 1-1"/>',
  cuadricula: '<path d="M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2m10 0h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M5 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2m10 0h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2"/>',
  filas: '<path d="M4.5 4.5h2a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1m6 .5h9.5a1 1 0 1 1 0 2H10.5a1 1 0 1 1 0-2m-6 5.5h2a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1m6 .5h9.5a1 1 0 1 1 0 2H10.5a1 1 0 1 1 0-2m-6 5.5h2a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1m6 .5h9.5a1 1 0 1 1 0 2H10.5a1 1 0 1 1 0-2"/>',
  tabla: '<path fill-rule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M5 9.5V18a1 1 0 0 0 1 1h3V9.5zm6 0V19h7a1 1 0 0 0 1-1V9.5z"/>',
  ordenar: '<path d="M7 3.5a1 1 0 0 1 .7.3l3 3a1 1 0 0 1-1.4 1.4L8 6.9V19a1 1 0 1 1-2 0V6.9L4.7 8.2a1 1 0 0 1-1.4-1.4l3-3a1 1 0 0 1 .7-.3m10 17a1 1 0 0 1-.7-.3l-3-3a1 1 0 0 1 1.4-1.4l1.3 1.3V5a1 1 0 1 1 2 0v12.1l1.3-1.3a1 1 0 0 1 1.4 1.4l-3 3a1 1 0 0 1-.7.3"/>',
  agrupar: '<path d="M6 3h12a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2m0 11h12a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2"/>',
  puntos: '<path d="M8 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/>',
  // el tiempo (clima.js)
  "sol-nube": '<path d="M13 8c3.17 0 4.97 2.1 5.23 4.64h.08a3.69 3.69 0 1 1 0 7.36H7.69a3.69 3.69 0 1 1 0-7.36h.08A4.95 4.95 0 0 1 13 8m-8.63 4.16c.14.35 0 .75-.32.94l-.09.04-.92.39a.75.75 0 0 1-.67-1.34l.1-.05.92-.38c.38-.16.82.02.98.4m6.48-4.83-.17.06c-1.78.63-3.06 2-3.61 3.82l-.07.25-.06.24-.2.04q-.92.19-1.68.71l-.23-.47a3.94 3.94 0 0 1 6.02-4.65m-7.9.03.1.04.92.38A.75.75 0 0 1 3.5 9.2l-.1-.04-.93-.38a.75.75 0 0 1 .47-1.42m3.8-2.99.05.1.39.92a.75.75 0 0 1-1.35.67l-.04-.1-.38-.92a.75.75 0 0 1 1.34-.67m4.36-.31c.35.14.53.52.44.87l-.03.1-.39.93a.75.75 0 0 1-1.42-.47l.04-.1.38-.93c.16-.38.6-.56.98-.4"/>',
  "nube": '<path d="M13 7c3.17 0 4.97 2.1 5.23 4.64h.08a3.69 3.69 0 1 1 0 7.36H7.69a3.69 3.69 0 1 1 0-7.36h.08A4.95 4.95 0 0 1 13 7m-3-3c1.62 0 3.05.82 3.9 2.06a8 8 0 0 0-.9-.05c-3 0-5.17 1.68-5.94 4.21l-.06.24-.06.24-.2.04a4.7 4.7 0 0 0-3.46 3.04A3.28 3.28 0 0 1 5.1 7.9h.25A4.7 4.7 0 0 1 10 4"/>',
  "lluvia": '<path d="M12 4c3.17 0 4.97 2.1 5.23 4.63h.08a3.69 3.69 0 1 1 0 7.37h-.59l-1.58 2.63a.75.75 0 0 1-1.34-.66l.04-.09L15 16h-2.13l-1.59 2.63a.75.75 0 0 1-1.34-.66l.04-.09L11.12 16H9L7.4 18.63a.75.75 0 0 1-1.35-.66l.05-.09L7.26 16h-.57a3.69 3.69 0 1 1 0-7.37h.08A4.95 4.95 0 0 1 12 4"/>',
  "nieve": '<path d="M9.75 18.15a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m-6.75-1a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5M12 4c3.17 0 4.97 2.1 5.23 4.63h.08a3.69 3.69 0 1 1 0 7.37H6.69a3.69 3.69 0 1 1 0-7.37h.08A4.95 4.95 0 0 1 12 4"/>',
};

// Los dibujos de las portadas, en un lienzo de 240×80. Se dibujan con el color del tema (currentColor) a distintas opacidades.
const DIBUJOS = {
  chip: '<g fill="none" stroke="currentColor" stroke-width="2" opacity=".55"><path d="M0 18h56v28h44V26h70M0 62h34v14h80V48h56v32M134 8v26h62v28h44M178 0v16h62"/></g><g fill="currentColor"><circle cx="56" cy="18" r="4"/><circle cx="100" cy="26" r="4"/><circle cx="114" cy="76" r="4"/><circle cx="196" cy="34" r="4"/></g><rect x="142" y="46" width="40" height="26" rx="4" fill="currentColor" opacity=".3"/>',
  base: '<g fill="currentColor" opacity=".35"><path d="M150 20c0-6 44-6 44 0v46c0 6-44 6-44 0z"/></g><g fill="none" stroke="currentColor" stroke-width="2" opacity=".8"><ellipse cx="172" cy="20" rx="22" ry="6"/><path d="M150 36c0 6 44 6 44 0M150 52c0 6 44 6 44 0"/></g><g stroke="currentColor" stroke-width="2" opacity=".45"><path d="M36 22h84M36 38h64M36 54h92M36 70h52"/></g><g fill="currentColor" opacity=".8"><rect x="20" y="18" width="8" height="8" rx="2"/><rect x="20" y="34" width="8" height="8" rx="2"/><rect x="20" y="50" width="8" height="8" rx="2"/></g>',
  hoja: '<circle cx="196" cy="22" r="13" fill="currentColor" opacity=".5"/><path d="M0 64Q44 40 88 58T176 52T240 46V80H0Z" fill="currentColor" opacity=".3"/><path d="M0 74Q66 58 132 72T240 66V80H0Z" fill="currentColor" opacity=".55"/><path d="M46 52q10-24 32-26q-4 22-32 26z" fill="currentColor" opacity=".7"/><path d="M28 22h44M38 30h26M116 16h40" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".4"/>',
  dialogo: '<path d="M124 10h82a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-50l-16 14V54h-16a10 10 0 0 1-10-10V20a10 10 0 0 1 10-10z" fill="currentColor" opacity=".3"/><path d="M30 26h56a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H54l-12 10V58H30a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8z" fill="none" stroke="currentColor" stroke-width="2" opacity=".7"/><g fill="currentColor" opacity=".8"><circle cx="46" cy="42" r="3"/><circle cx="58" cy="42" r="3"/><circle cx="70" cy="42" r="3"/></g><path d="M140 30h52M140 40h34" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
  red: '<g fill="none" stroke="currentColor" stroke-width="2" opacity=".5"><path d="M44 24L108 44L172 18M108 44L140 70M108 44L66 68M172 18L212 50L140 70"/></g><g fill="currentColor"><circle cx="44" cy="24" r="7" opacity=".7"/><circle cx="108" cy="44" r="11" opacity=".85"/><circle cx="172" cy="18" r="7" opacity=".7"/><circle cx="140" cy="70" r="6" opacity=".6"/><circle cx="66" cy="68" r="5" opacity=".6"/><circle cx="212" cy="50" r="6" opacity=".6"/></g>',
  libro: '<g fill="currentColor"><rect x="150" y="16" width="14" height="56" rx="2" opacity=".6"/><rect x="168" y="22" width="12" height="50" rx="2" opacity=".4"/><rect x="184" y="12" width="16" height="60" rx="2" opacity=".7"/><rect x="204" y="26" width="10" height="46" rx="2" opacity=".35"/></g><path d="M24 28h80M24 42h96M24 56h60" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".4"/>',
  web: '<g fill="none" stroke="currentColor" stroke-width="2" opacity=".7"><rect x="126" y="10" width="100" height="62" rx="6"/><path d="M126 23h100"/></g><g fill="currentColor"><circle cx="135" cy="16.5" r="2.5" opacity=".8"/><circle cx="143" cy="16.5" r="2.5" opacity=".8"/><circle cx="151" cy="16.5" r="2.5" opacity=".8"/><rect x="136" y="32" width="52" height="8" rx="3" opacity=".55"/><rect x="136" y="46" width="80" height="5" rx="2" opacity=".35"/><rect x="136" y="56" width="64" height="5" rx="2" opacity=".35"/><rect x="196" y="32" width="20" height="8" rx="3" opacity=".7"/></g><path d="M0 76Q40 54 80 66T160 62T240 58V80H0Z" fill="currentColor" opacity=".25"/>',
  bloques: '<g fill="currentColor"><rect x="150" y="42" width="22" height="22" opacity=".55"/><rect x="172" y="42" width="22" height="22" opacity=".35"/><rect x="194" y="42" width="22" height="22" opacity=".55"/><rect x="161" y="20" width="22" height="22" opacity=".75"/><rect x="183" y="20" width="22" height="22" opacity=".45"/><rect x="172" y="-2" width="22" height="22" opacity=".3"/><rect x="0" y="64" width="240" height="16" opacity=".25"/><rect x="0" y="64" width="240" height="4" opacity=".45"/><rect x="40" y="38" width="9" height="26" opacity=".5"/><rect x="28" y="20" width="33" height="22" opacity=".35"/></g>',
  proyecto: '<g fill="currentColor"><rect x="136" y="16" width="44" height="54" rx="5" opacity=".3"/><rect x="186" y="16" width="44" height="40" rx="5" opacity=".3"/></g><g fill="currentColor" opacity=".8"><rect x="142" y="24" width="32" height="10" rx="3"/><rect x="142" y="40" width="32" height="10" rx="3" opacity=".6"/><rect x="192" y="24" width="32" height="10" rx="3"/></g><path d="M24 30h80M24 44h60M24 58h88" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".4"/>',
};

const svg = (viewBox, trazos, clase) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", viewBox);
  s.setAttribute("class", clase);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = trazos;
  return s;
};

export const icono = (nombre) => svg("0 0 24 24", ICONOS[nombre] ?? ICONOS.libro, "icono");

// Un ícono dentro de un cuadrado redondeado, teñido con un color (el del ramo, por ejemplo).
export function insignia(nombre, color, clase = "") {
  const i = el("span", { className: "insignia " + clase }, icono(nombre));
  i.style.setProperty("--c", color);
  return i;
}

export function portada(tema, color, clase = "", foto) {
  const p = el("div", { className: "portada " + clase }, svg("0 0 240 80", DIBUJOS[tema] ?? DIBUJOS.libro, "dibujo"), insignia(tema, color, "grande"));
  p.style.setProperty("--c", color);
  if (/^https?:\/\//.test(foto ?? "")) { // la foto va encima del dibujo; si no carga, se sigue viendo el dibujo
    const img = el("img", { className: "foto", src: foto, alt: "", loading: "lazy", decoding: "async" });
    img.onerror = () => img.remove();
    p.querySelector(".dibujo").after(img);
    p.classList.add("con-foto");
  }
  p.querySelector(".dibujo").setAttribute("preserveAspectRatio", "xMidYMid slice");
  return p;
}

export const elegir = (texto, reglas, porDefecto) => reglas.find(([palabras]) => palabras.test(texto ?? ""))?.[1] ?? porDefecto;

// Una barra delgada de avance (0 a 1), con el color --c de lo que la rodea. marca (0 a 1, opcional): una rayita ahí; nombre: lo que dice al pasar encima.
export function progreso(fraccion, marca, nombre = "Mínimo") {
  const relleno = el("i");
  relleno.style.width = Math.max(0, Math.min(1, fraccion ?? 0)) * 100 + "%";
  const b = el("span", { className: "progreso" }, relleno);
  if (marca != null) {
    const raya = el("b", { title: `${nombre}: ${Math.round(marca * 100)}%` });
    raya.style.left = marca * 100 + "%";
    b.append(raya);
  }
  return b;
}

// Un anillo de avance (0 a 1) con un texto al medio. pathLength=100 deja escribir el avance como porcentaje directo.
export function anillo(fraccion, texto) {
  const pct = Math.round(Math.max(0, Math.min(1, fraccion ?? 0)) * 100);
  const a = el("span", { className: "anillo-avance" }, svg("0 0 44 44",
    `<circle cx="22" cy="22" r="18" pathLength="100" class="pista"/>${pct ? `<circle cx="22" cy="22" r="18" pathLength="100" class="lleno" stroke-dasharray="100" stroke-dashoffset="${100 - pct}"/>` : ""}`, "aro"),
    el("b", { textContent: texto ?? pct + "%" }));
  return a;
}

export const pastilla = (nombre, texto, clase = "") => el("span", { className: "pastilla " + clase }, icono(nombre), texto);

// Hace un cambio en la caja (cambiar) y anima lo que se movió: cada elemento con data-id viaja desde donde estaba
// hasta donde quedó, y lo nuevo aparece. Usa View Transitions del navegador, que dibuja el viaje por encima de todo
// (así una tarjeta cruza de una columna a otra sin cortarse). Sin soporte, con «reducir movimiento» o si la caja
// no está a la vista, solo hace el cambio.
export function moverConSuavidad(caja, cambiar) {
  if (!document.startViewTransition || !caja.checkVisibility() || matchMedia("(prefers-reduced-motion: reduce)").matches) return cambiar();
  const nombrar = (nombre) => caja.querySelectorAll("[data-id]").forEach((x) => (x.style.viewTransitionName = nombre(x)));
  nombrar((x) => "m-" + x.dataset.id);
  const t = document.startViewTransition(() => { cambiar(); nombrar((x) => "m-" + x.dataset.id); });
  t.finished.finally(() => nombrar(() => ""));
}

// Paso 253: como moverConSuavidad, pero dentro de una lista que se desliza (Plan de hoy). View Transitions dibuja el
// viaje por encima de todo, así que las tarjetas se salían de su ventana; aquí cada una se mueve con transform, en su
// sitio, y la lista la corta en sus bordes. La escala (zoom de la web y del escritorio) sale de cada elemento.
export function deslizarDentro(caja, cambiar) {
  if (!caja.checkVisibility() || matchMedia("(prefers-reduced-motion: reduce)").matches) return cambiar();
  const lugares = () => new Map([...caja.querySelectorAll("[data-id]")].map((x) => [x.dataset.id, x.getBoundingClientRect()]));
  const antes = lugares(), arriba = caja.scrollTop;
  cambiar();
  caja.scrollTop = arriba;
  const css = getComputedStyle(document.documentElement);
  const duration = parseFloat(css.getPropertyValue("--lento")) * 1000 || 400; // --lento está en segundos
  const easing = css.getPropertyValue("--suave-curva").trim() || "ease";
  for (const x of caja.querySelectorAll("[data-id]")) {
    const de = antes.get(x.dataset.id), a = x.getBoundingClientRect();
    const dy = de ? (de.top - a.top) / (a.height / x.offsetHeight || 1) : 0;
    if (!de) x.animate({ opacity: [0, getComputedStyle(x).opacity] }, { duration, easing });
    else if (Math.abs(dy) > 1) x.animate({ transform: [`translateY(${dy}px)`, "none"] }, { duration, easing });
  }
}

// Un paso de un resorte amortiguado justo para no pasarse ni rebotar (paso 92, sacado de la cámara del paso 91):
// dónde queda x, y con qué velocidad, dt segundos después, si lo empuja hacia meta con esa rigidez (más rígido =
// llega más rápido). Es la fórmula exacta, así no se descontrola aunque un cuadro tarde. Lo usan la cámara del
// escritorio y la dona de Finanzas; cualquier cosa que deba moverse suave puede usarlo.
export function resorte(x, vel, meta, rigidez, dt) {
  const x0 = x - meta, a = vel + rigidez * x0, e = Math.exp(-rigidez * dt);
  return [meta + (x0 + a * dt) * e, (vel - rigidez * a * dt) * e];
}

// Paso 98: el resorte listo para usar. conResorte(dibujar) devuelve ir(metas, rigidez): cada número de «metas»
// (ej. { x: 120, ancho: 48 }) viaja hacia su meta con su resorte y en cada cuadro se llama dibujar(valores).
// «rigidez» es un número para todos o uno por número (ej. { x: 30, ancho: 16 }). La primera vez cada número
// aparece ya en su meta; si le cambias la meta a medio camino sigue desde donde iba, sin tirones. Sin animar
// (o con «reducir movimiento») llega de una. Se detiene solo cuando a todos les falta menos de una décima.
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");
export function conResorte(dibujar) {
  const ahora = {}, vel = {}, meta = {}, rigidez = {};
  let cuadro = 0, ultimo = 0;
  const llegar = () => { cancelAnimationFrame(cuadro); cuadro = 0; Object.assign(ahora, meta); for (const k in vel) vel[k] = 0; dibujar(ahora); };
  const avanzar = (t) => {
    const dt = Math.min(0.064, Math.max(0, t - ultimo) / 1000);
    ultimo = t;
    let falta = false;
    for (const k in meta) {
      [ahora[k], vel[k]] = resorte(ahora[k], vel[k], meta[k], rigidez[k], dt);
      if (Math.abs(ahora[k] - meta[k]) > 0.1 || Math.abs(vel[k]) > 1) falta = true;
    }
    if (!falta) return llegar();
    dibujar(ahora);
    cuadro = requestAnimationFrame(avanzar);
  };
  return (metas, fuerza, animar = true) => {
    for (const k in metas) {
      if (!(k in ahora)) { ahora[k] = metas[k]; vel[k] = 0; }
      meta[k] = metas[k];
      rigidez[k] = fuerza[k] ?? fuerza;
    }
    if (!animar || sinMovimiento.matches) return llegar();
    if (!cuadro) { ultimo = performance.now(); cuadro = requestAnimationFrame(avanzar); }
  };
}

// Paso 98: el mismo resorte, escrito como curva de CSS (linear() con 40 puntos) y cuánto dura, para que las
// transiciones de CSS se muevan igual que lo que anima conResorte. Dura hasta que le falta una milésima.
export function curvaDeResorte(rigidez) {
  const tiempo = 9.23 / rigidez, puntos = [];
  for (let i = 0; i <= 40; i++) puntos.push(+(1 - resorte(1, 0, 0, rigidez, (tiempo * i) / 40)[0]).toFixed(4));
  puntos[40] = 1;
  return { curva: `linear(${puntos.join(", ")})`, tiempo: tiempo.toFixed(2) + "s" };
}

// Paso 336: el ícono de Claude, para «Abrir en Claude». Relleno, en su color (--marca-claude).
const CLAUDE = "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z";
export function iconoClaude() {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", "claude-dibujo");
  p.setAttribute("d", CLAUDE);
  s.append(p);
  return s;
}
