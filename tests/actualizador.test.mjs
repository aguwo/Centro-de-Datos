// sw.js: la versión nueva se baja por detrás y solo se usa entera (con cachés y red de mentira).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const RAIZ = "https://x.test/web/", V1 = "Fri, 01 Jan 2027 01:00:00 GMT", V2 = "Fri, 01 Jan 2027 02:00:00 GMT";
function armar() {
  const guardado = new Map(), sitio = new Map(), oyentes = {}, avisos = [];
  const llave = (r) => (typeof r === "string" ? r : r.url);
  const caja = (m) => ({ match: async (r) => m.get(llave(r))?.clone(), put: async (r, res) => void m.set(llave(r), res), keys: async () => [...m.keys()].map((url) => ({ url })) });
  const caches = { open: async (n) => caja(guardado.get(n) ?? guardado.set(n, new Map()).get(n)), keys: async () => [...guardado.keys()], delete: async (n) => guardado.delete(n) };
  const publicar = (fecha, archivos, atrasados = {}) => { sitio.clear(); for (const [ruta, texto] of Object.entries(archivos)) sitio.set(RAIZ + ruta, { texto, fecha: atrasados[ruta] ?? fecha }); };
  const fetch = async (r) => { const x = sitio.get(llave(r)); return x ? new Response(x.texto, { headers: { "last-modified": x.fecha } }) : new Response("", { status: 404 }); };
  const self = { registration: { scope: RAIZ }, addEventListener: (t, f) => (oyentes[t] = f), skipWaiting() {}, clients: { claim() {}, matchAll: async () => [{ postMessage: (m) => avisos.push(m) }] } };
  const reiniciar = () => vm.runInNewContext(readFileSync(new URL("../docs/sw.js", import.meta.url), "utf8"), { self, caches, fetch, location: new URL(RAIZ), Response, URL, setTimeout: (f) => f() });
  reiniciar();
  const pedir = async (ruta, pestana = "a", mode = "cors") => {
    let res; const esperas = [];
    const url = RAIZ + ruta, doc = mode === "navigate";
    oyentes.fetch({ request: { url, method: "GET", mode }, clientId: doc ? "" : pestana, resultingClientId: doc ? pestana : "", respondWith: (p) => (res = p), waitUntil: (p) => esperas.push(p) });
    const t = await (await res).text();
    await Promise.all(esperas);
    return t;
  };
  return { publicar, pedir, guardado, avisos, reiniciar };
}
const web = (v) => ({ "": `<script src="js/main.js"></script> ${v}`, "js/main.js": `import "./otro.js"; // ${v}`, "js/otro.js": `// ${v}` });

test("abre al tiro la que hay, baja la nueva por detrás y la usa entera al volver", async () => {
  const s = armar();
  s.publicar(V1, web("uno"));
  for (const r of ["", "js/main.js", "js/otro.js"]) await s.pedir(r, "a", r ? "cors" : "navigate");
  s.publicar(V2, { ...web("dos"), "js/otro.js": `import "./nuevo.js"; // dos`, "js/nuevo.js": "// dos" });
  assert.match(await s.pedir("", "b", "navigate"), /uno/); // al tiro, la de antes
  assert.match(await s.pedir("js/otro.js", "b"), /uno/);   // sin mezclar
  assert.equal(s.avisos.at(-1)?.fecha, V2);
  assert.match(await s.pedir("", "c", "navigate"), /dos/);
  assert.match(await s.pedir("js/nuevo.js", "c"), /dos/);
  assert.match(await s.pedir("js/otro.js", "b"), /uno/);   // la pestaña abierta sigue con la suya
});

test("la primera vez arma la copia entera: lo que no se había pedido también es de esa versión", async () => {
  const s = armar();
  s.publicar(V1, web("uno"));
  await s.pedir("", "a", "navigate");
  s.publicar(V2, web("dos"));
  assert.match(await s.pedir("js/otro.js", "a"), /uno/);
});

test("al reiniciarse el service worker, cada pestaña sigue con su versión", async () => {
  const s = armar();
  s.publicar(V1, web("uno"));
  await s.pedir("", "a", "navigate");
  s.publicar(V2, web("dos"));
  await s.pedir("", "b", "navigate");
  s.reiniciar();
  await s.pedir("", "c", "navigate");
  assert.match(await s.pedir("js/otro.js", "b"), /uno/);
});

test("si un archivo todavía es el viejo, no cambia de versión", async () => {
  const s = armar();
  s.publicar(V1, web("uno"));
  for (const r of ["", "js/main.js", "js/otro.js"]) await s.pedir(r, "a", r ? "cors" : "navigate");
  s.publicar(V2, web("dos"), { "js/otro.js": V1 }); // un servidor de caché atrasado
  await s.pedir("", "b", "navigate");
  assert.match(await s.pedir("", "c", "navigate"), /uno/);
  assert.equal(s.avisos.length, 0);
  assert.equal(s.guardado.has("web-v:" + V2), false);
});
