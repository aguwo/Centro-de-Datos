// Paso 152: que todos tengan la versión nueva apenas se publica.
// GitHub Pages deja que el navegador guarde cada archivo 10 minutos, y cada archivo por su cuenta: por eso, recién
// publicada, unos veían la web nueva y otros la vieja (o una mezcla). Este service worker se pone entre la web y la red,
// solo para los archivos de la web (Supabase y el CDN pasan directo):
//   - La página se pide siempre a la red. Cada publicación le cambia la fecha (Last-Modified): si cambió, se bota
//     todo lo guardado y lo demás se vuelve a pedir. Así nunca se mezclan archivos de dos versiones.
//   - Los js, css e imágenes salen de lo guardado (rápido); lo que falta se pide a la red, sin el caché del navegador.
//   - Sin internet, sale todo de lo guardado.
const CAJA = "web", VERSION = "version";

self.addEventListener("install", () => self.skipWaiting()); // la primera vez se pone a trabajar al tiro
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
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
  const res = await fetch(r, { cache: "no-cache" });
  if (res.ok) await caja.put(r, res.clone());
  return res;
}
