// Paso 152: que todos tengan la versión nueva apenas se publica, sin mezclar archivos de dos versiones.
// GitHub Pages cambia la fecha (Last-Modified) de TODOS los archivos en cada publicación y deja guardarlos 10 minutos,
// cada uno por su cuenta. Este service worker se pone entre la web y la red, solo para los archivos de la web
// (Supabase y el CDN pasan directo).
//
// La versión nueva se baja por detrás: antes, al abrir tras publicar, se botaba todo y había que esperar a que bajaran
// ~200 archivos con la pantalla a medias. Ahora la página y sus archivos salen de la última copia COMPLETA y, mientras
// tanto, se baja la nueva en otra caja. Solo se cambia si todos sus archivos traen la misma fecha que la página (paso 155:
// un servidor de caché puede tener todavía el viejo). Al terminar se avisa a la web («version-lista»).
// Cada pestaña sigue con su versión hasta recargar: la anterior se guarda hasta la publicación siguiente.
//
// Paso 224: la pantalla para conectar tu IA (oauth/) no pasa por aquí: Claude la abre sin la barra del final, GitHub
// Pages la redirige y Chrome rechaza una respuesta ya redirigida (ERR_FAILED). Además lleva un permiso de un solo uso.
const PUNTERO = "web-puntero", PREFIJO = "web-v:";
// Lo de por detrás parte cuando la web ya cargó, para no quitarle red. La primera copia espera más: esa visita baja todo.
const DESPUES = 8000, PRIMERA_VEZ = 30_000; // ms

self.addEventListener("install", () => self.skipWaiting()); // la primera vez se pone a trabajar al tiro
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter((k) => k !== PUNTERO && !k.startsWith(PREFIJO)).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  const url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith(new URL("oauth/", self.registration.scope).pathname)) return; // paso 224
  if (r.mode === "navigate") e.respondWith(pagina(e, url));
  else e.respondWith(archivo(e));
});

const leer = async (que) => (await (await caches.open(PUNTERO)).match(que))?.json();
const anotar = async (que, x) => (await caches.open(PUNTERO)).put(que, new Response(JSON.stringify(x)));
const fecha = (res) => res.headers.get("last-modified") ?? "";
const pedir = (url) => fetch(url, { cache: "no-cache" });
const sinConsulta = (url) => url.origin + url.pathname.replace(/index\.html$/, ""); // la vuelta de Google trae parámetros: no se guardan

// Qué versión le tocó a cada pestaña. Solo hace falta mientras conviven dos.
const deCada = new Map();
// El navegador apaga el service worker cuando quiere: lo anotado se junta con lo de antes, sin pisarlo.
const recordar = async () => { for (const [k, v] of (await leer("pestanas")) ?? []) if (!deCada.has(k)) deCada.set(k, v); };
async function asignar(id, version) {
  deCada.set(id, version);
  await recordar();
  await anotar("pestanas", [...deCada].slice(-20));
}
async function versionDe(id) {
  if (!deCada.has(id)) await recordar();
  return deCada.get(id) ?? (await leer("actual"));
}

async function pagina(e, url) {
  const version = await leer("actual");
  const guardada = version && (await (await caches.open(PREFIJO + version)).match(sinConsulta(url)));
  if (guardada) {
    e.waitUntil(asignar(e.resultingClientId, version).then(() => luego(DESPUES)));
    return guardada;
  }
  try {
    const res = await pedir(url.href);
    if (res.redirected) return Response.redirect(res.url, 302); // paso 224: una respuesta redirigida no sirve para abrir una página
    if (res.ok) {
      await asignar(e.resultingClientId, fecha(res));
      // Todavía no hay una copia entera (primera vez): se arma por detrás, y recién ahí se abre desde ella.
      if (!version) e.waitUntil(luego(PRIMERA_VEZ));
      if (!version || fecha(res) === version) await (await caches.open(PREFIJO + fecha(res))).put(sinConsulta(url), res.clone());
    }
    return res;
  } catch {
    return Response.error();
  }
}

async function archivo(e) {
  const version = await versionDe(e.clientId), caja = await caches.open(PREFIJO + version);
  const guardado = await caja.match(e.request);
  if (guardado) return guardado;
  const res = await fetch(e.request, { cache: "no-cache" });
  if (res.ok && fecha(res) === version) await caja.put(e.request, res.clone());
  return res;
}

// ¿Hay una publicación nueva? Si la hay, se baja entera y recién ahí pasa a ser la actual. Una vez a la vez.
let revisando = null;
const revisar = () => (revisando ??= bajarNueva().catch(() => {}).finally(() => (revisando = null)));
const luego = (ms) => new Promise((ok) => setTimeout(ok, ms)).then(revisar);

// Lo que un archivo pide a otros: así la copia nueva trae también los módulos que antes no existían.
function queMasPide(texto, url) {
  const dichos = url.endsWith(".js") ? texto.matchAll(/^\s*(?:import|export)\b[^;'"]*?(?:from\s*)?["'](\.{1,2}\/[^"']+)["']/gm)
    : texto.matchAll(/(?:src|href)="(?![a-z]+:|#|\/\/)([^"]+\.(?:js|css))"/g);
  return [...dichos].map((m) => new URL(m[1], url).href);
}
async function bajarNueva() {
  const antes = await leer("actual"); // sin «antes»: la primera copia entera
  const raiz = self.registration.scope, pag = await pedir(raiz);
  const nueva = fecha(pag);
  // Un servidor de caché atrasado puede contestar con la publicación de antes: no se retrocede.
  if (!pag.ok || pag.redirected || !(Date.parse(nueva) > Date.parse(antes ?? 0))) return;
  const vieja = await caches.open(PREFIJO + (antes ?? nueva)), caja = await caches.open(PREFIJO + nueva);
  const van = new Set((await vieja.keys()).map((r) => r.url).filter((u) => u !== raiz));
  for (const u of queMasPide(await pag.clone().text(), raiz)) van.add(u);
  const cola = [...van];
  let mal = false;
  const uno = async () => {
    while (cola.length && !mal) {
      const url = cola.shift(), res = await pedir(url);
      if (res.status === 404) continue; // ese archivo ya no existe
      if (!res.ok || fecha(res) !== nueva) { mal = true; break; }
      if (/\.(js|html)$/.test(new URL(url).pathname)) for (const u of queMasPide(await res.clone().text(), url)) if (!van.has(u)) { van.add(u); cola.push(u); }
      await caja.put(url, res);
    }
  };
  await Promise.all(Array.from({ length: 6 }, () => uno().catch(() => { mal = true; })));
  if (mal) return void (antes && (await caches.delete(PREFIJO + nueva))); // se intenta de nuevo en la próxima revisión
  await caja.put(raiz, pag);
  await anotar("actual", nueva);
  for (const k of await caches.keys()) if (k.startsWith(PREFIJO) && k !== PREFIJO + antes && k !== PREFIJO + nueva) await caches.delete(k);
  if (antes) for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage({ tipo: "version-lista", fecha: nueva });
}

// La web pregunta «¿hay versión nueva lista?» (main.js): contesta la fecha de la última copia completa.
self.addEventListener("message", (e) => {
  if (e.data?.tipo !== "revisar" || !e.ports[0]) return;
  e.waitUntil(revisar().then(async () => e.ports[0].postMessage({ fecha: (await leer("actual")) ?? "" })));
});

// Paso 7 del gestor: los avisos al celular (los manda estado-servidor/avisos.mjs, cifrados para este aparato).
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* sin datos */ }
  e.waitUntil(self.registration.showNotification(m.titulo || "Martita", {
    body: m.texto || "", tag: m.sesion || "martita", renotify: true, data: { sesion: m.sesion || "" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const sesion = e.notification.data?.sesion;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const web = abiertas.find((c) => c.url.startsWith(self.registration.scope) && !c.url.includes("/oauth/"));
    if (!web) return self.clients.openWindow(self.registration.scope + (sesion ? `?sesion=${encodeURIComponent(sesion)}` : ""));
    await web.focus();
    if (sesion) web.postMessage({ tipo: "abrir-sesion", sesion });
  })());
});
