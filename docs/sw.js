// Paso 152: que todos tengan la versión nueva apenas se publica.
// GitHub Pages deja que el navegador guarde cada archivo 10 minutos, y cada archivo por su cuenta: por eso, recién
// publicada, unos veían la web nueva y otros la vieja (o una mezcla). Este service worker se pone entre la web y la red,
// solo para los archivos de la web (Supabase y el CDN pasan directo):
//   - La página se pide siempre a la red. Cada publicación le cambia la fecha (Last-Modified): si cambió, se bota
//     todo lo guardado y lo demás se vuelve a pedir. Así nunca se mezclan archivos de dos versiones.
//   - Los js, css e imágenes salen de lo guardado (rápido); lo que falta se pide a la red.
//   - Sin internet, sale todo de lo guardado.
//
// Paso 155: sin mezclas que se quedan pegadas. GitHub Pages reparte la web desde servidores de caché (Fastly) que
// también guardan cada archivo hasta 10 minutos, cada uno por su cuenta. Justo después de publicar, uno podía recibir
// la página nueva con algunos js viejos; antes eso se arreglaba solo a los 10 minutos, pero aquí quedaba guardado
// hasta la próxima publicación, y cada persona con su propia mezcla. Ahora:
//   - Un archivo solo se guarda si es de la misma publicación que la página (misma fecha, Last-Modified). Si llega
//     uno de otra (un servidor de caché todavía tenía el viejo), se usa esa vez pero no se guarda: la próxima vez se
//     pide de nuevo. Una mezcla puede durar unos minutos recién publicado, pero ya no se queda pegada.
//   - Al instalarse esta versión se bota todo lo guardado antes: así se arregla quien ya tenía una mezcla.
//   (Pedir con ?v= en la dirección no sirve: el caché de GitHub Pages no mira lo que va después del ?.)
const CAJA = "web-155", VERSION = "version";

self.addEventListener("install", () => self.skipWaiting()); // la primera vez se pone a trabajar al tiro
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter((k) => k !== CAJA).map((k) => caches.delete(k))); // lo de antes, fuera
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(r.mode === "navigate" ? pagina(r) : archivo(r));
});

async function pagina(r) {
  const caja = await caches.open(CAJA);
  try {
    const res = await fetch(r.url, { cache: "no-cache" });
    const ahora = res.headers.get("last-modified") ?? "", antes = await (await caja.match(VERSION))?.text();
    if (res.ok && antes !== ahora) {
      await Promise.all((await caja.keys()).map((k) => caja.delete(k)));
      await caja.put(VERSION, new Response(ahora));
    }
    if (res.ok) await caja.put(r.url, res.clone());
    return res;
  } catch {
    return (await caja.match(r.url)) ?? Response.error();
  }
}

async function archivo(r) {
  const caja = await caches.open(CAJA), guardado = await caja.match(r);
  if (guardado) return guardado;
  const version = await (await caja.match(VERSION))?.text();
  const res = await fetch(r, { cache: "no-cache" });
  if (res.ok && (!version || res.headers.get("last-modified") === version)) await caja.put(r, res.clone());
  return res;
}
