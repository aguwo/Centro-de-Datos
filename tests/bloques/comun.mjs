// Lo que comparten web.mjs y bocetos.mjs (paso 324): la web, la sesión, la base y la IA de prueba. Ver correr.sh. Ana (dueña del servidor) y Beto comparten el proyecto «Viaje». La IA de Ana crea los bloques.
import { chromium, webkit, devices } from "playwright";
import { createClient } from "@supabase/supabase-js";
import http from "node:http";
import { createHmac } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join, normalize } from "node:path";
import { atenderPost } from "./mcp/servidor.ts";
import { crearRepositorio } from "./mcp/repositorio.ts";

export const { BASE, CLAVE } = process.env, WEB = "/repo/docs", U = readFileSync(WEB + "/config.js", "utf8").match(/SUPABASE_URL = "([^"]+)"/)[1];
export let bien = 0, mal = 0;
export const vale = (x, que) => { x ? bien++ : mal++; console.log(x ? "  ok " : "  MAL", que); };
export const espera = async (f, que, ms = 12_000) => { const t = Date.now(); let r, e; do { try { if ((r = await f())) break; } catch (x) { e = x; } await new Promise((z) => setTimeout(z, 250)); } while (Date.now() - t < ms); vale(r, que + (r || !e ? "" : " · " + e.message.split("\n")[0])); return r; };

// ---------- La web, la sesión y la base ----------
export const TIPO = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml" };
http.createServer((q, s) => { // PostgREST va sin CORS por aquí mismo; lo demás, los archivos de la web
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = join(WEB, normalize(p)); if (!existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": TIPO[f.split(".").pop()] ?? "application/octet-stream" }); s.end(readFileSync(f));
}).listen(8080);
export const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
export const token = (sub, mas) => { const c = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 7200, ...mas }); return c + "." + createHmac("sha256", CLAVE).update(c).digest("base64url"); };
export const ANA = "11111111-1111-1111-1111-111111111111", BETO = "22222222-2222-2222-2222-222222222222", CASA = "a0000000-0000-0000-0000-000000000001", PIEZA = "b0000000-0000-0000-0000-000000000001";
export const rest = async (quien, ruta, o = {}) => { const r = await fetch(BASE + "/" + ruta, { ...o, headers: { authorization: "Bearer " + token(quien), "content-type": "application/json", prefer: "return=representation", ...o.headers } }); const t = await r.text(); return t ? JSON.parse(t) : null; };
export const alCliente = (t, canal) => createClient("http://x", "x", { global: { fetch: (u, i) => fetch(String(u).replace("http://x/rest/v1", BASE), i), headers: { Authorization: "Bearer " + t, "x-centro-canal": canal } }, auth: { persistSession: false } });
export async function ia(quien, name, args) { // la IA conectada: el servidor MCP de verdad, con un token que trae client_id
  const db = alCliente(token(quien, { client_id: "ia-de-prueba" }), "mcp");
  const r = await atenderPost(new Request("http://x", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) }), crearRepositorio(db, quien));
  const { result } = await r.json(); return result.isError ? { error: result.content[0].text } : result.structuredContent.resultado;
}
for (let i = 0; i < 60; i++) { try { if (Array.isArray(await rest(ANA, "bloques"))) break; } catch { /* todavía parte */ } await new Promise((z) => setTimeout(z, 500)); }

export const nav = await chromium.launch(), salidas = [];
export async function entrar(quien, pagina, { celular, sinSql, sin52, iphone, nav: otro, antes } = {}) {
  const ctx = await (iphone ?? otro ?? nav).newContext({ ...(iphone ? devices["iPhone 14"] : celular ? devices["Pixel 7"] : { viewport: { width: 1360, height: 1000 } }), locale: "es-CL", timezoneId: "America/Santiago", serviceWorkers: "block" });
  const user = { id: quien, aud: "authenticated", role: "authenticated", email: "x@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const ses = { access_token: token(quien, { session_id: "s-" + quien.slice(0, 4) }), refresh_token: "r", token_type: "bearer", expires_in: 7200, expires_at: Math.floor(Date.now() / 1000) + 7200, user };
  await ctx.addInitScript(([k, v]) => { if (self === top) localStorage.setItem(k, v); }, [`sb-${new URL(U).hostname.split(".")[0]}-auth-token`, JSON.stringify(ses)]);
  // Todo lo que no es la web ni su base queda anotado: por aquí se vería una fuga. (blob: es el hilo del bloque: WebKit también lo pasa por aquí.)
  await ctx.route((u) => u.hostname !== "127.0.0.1" && u.protocol !== "blob:", async (r) => {
    const q = r.request(), u = new URL(q.url());
    if (u.origin === U && u.pathname.startsWith("/rest/v1/")) {
      const ruta = u.pathname.slice(9) + u.search;
      if (sin52 && ruta.startsWith("bloque_archivos")) return r.fulfill({ status: 404, json: { code: "PGRST205", message: "no existe" } });
      if (sinSql && /^(bloque|rpc\/bloque)/.test(ruta)) return r.fulfill({ status: 404, json: { code: "PGRST205", message: "no existe" } });
      if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
      const x = await fetch(BASE + "/" + ruta, { method: q.method(), headers: Object.fromEntries(Object.entries(q.headers()).filter(([k]) => ["authorization", "content-type", "prefer", "accept", "range", "x-centro-canal"].includes(k))), body: q.postData() ?? undefined });
      return r.fulfill({ status: x.status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: x.status === 204 ? undefined : Buffer.from(await x.arrayBuffer()) });
    }
    if (u.origin === U) return u.pathname === "/auth/v1/user" ? r.fulfill({ json: user, headers: { "access-control-allow-origin": "*" } }) : r.abort();
    if (/^(cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname)) return r.continue();
    salidas.push(u.href);
    return u.href === "https://a.example.com/dolar" ? r.fulfill({ json: { valor: 950 }, headers: { "access-control-allow-origin": "*" } }) : r.fulfill({ body: "x", headers: { "access-control-allow-origin": "*" } });
  });
  await antes?.(ctx);
  const p = await ctx.newPage(); p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  await p.goto(`http://127.0.0.1:8080/#pagina:${pagina}`); await p.waitForSelector(".cuerpo-pagina .grupo-carpeta", { timeout: 60_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
  return p;
}
export const tarjeta = (p, nombre) => p.locator(".cuerpo-pagina > .programado", { hasText: nombre });
// Lo tuyo corre directo en la página (en su sombra, donde los localizadores entran solos); lo de otra persona, en la caja (un iframe).
export const adentro = (p, nombre) => tarjeta(p, nombre).locator(".caja-bloque body");
export const enCaja = (p, nombre) => tarjeta(p, nombre).locator("iframe").contentFrame().locator("body");
// Un bloque corre solo si se ve: se baja hasta él. Se pide la lectura para no esperar los 30 s del respaldo (ese se mide en el apagado).
export const releer = (p) => p.evaluate(() => import("/js/bloques-datos.js").then((m) => m.recargarBloques()));
export const dice = (p, nombre, que) => espera(async () => (await releer(p), await tarjeta(p, nombre).scrollIntoViewIfNeeded({ timeout: 1000 }), await ((await tarjeta(p, nombre).locator("iframe").count()) ? enCaja : adentro)(p, nombre).innerText({ timeout: 1000 })).includes(que), `«${nombre}» muestra «${que}»`);
export const ajeno = (p) => p.evaluate(() => document.dispatchEvent(new CustomEvent("datos", { detail: {} }))); // un redibujo cualquiera
export const resultado = () => [bien, mal];

// Paso 329: clic derecho de verdad en lo vacío de una página (el fondo, no algo que va encima) y lo que ofrece su menú.
export async function menuDePagina(p, a) {
  const punto = await p.evaluate((x) => {
    const s = document.getElementById(x), r = s.getBoundingClientRect(), fondo = ":is(.apartado, .columnas, .columna, .cuerpo-pagina, .franja-bloques, .grupos-widgets, .marco-pagina, .mundo-pagina, [data-menu-pagina])";
    for (let y = Math.min(innerHeight, r.bottom) - 3; y > Math.max(0, r.top); y -= 6) for (let i = Math.max(0, r.left) + 3; i < Math.min(innerWidth, r.right); i += 6) {
      const e = document.elementFromPoint(i, y);
      if (e && s.contains(e) && e.matches(fondo)) return [i, y];
    }
    return null;
  }, a);
  if (!punto) throw new Error("sin fondo donde hacer clic en " + a);
  await p.mouse.click(...punto, { button: "right" });
  return p.locator(".menu-contextual");
}
export const crearEn = async (p, a) => (await menuDePagina(p, a)).getByText("Crear bloque", { exact: true }).click();

// Lo que se hace con la página está en su menú (no hay botones arriba): cada texto es una opción; con varios, se entra en su sublista.
// El menú se pide directo a la página (con la página llena no siempre hay fondo a la vista); el clic de verdad lo prueba menuDePagina.
export async function enPagina(p, ...textos) {
  await p.locator("#pagina .w-pagina-carpeta").evaluate((x) => x.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 200, clientY: 200, button: 2 })));
  for (const t of textos) await p.locator(".menu-contextual button", { has: p.getByText(t, { exact: true }) }).click();
}
export const editarPagina = (p) => enPagina(p, "Editar página");
