// Paso 4 del gestor cómodo: escuchar en vez de preguntar, con un WebSocket y una base falsos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { despertador, escucharAvisos } from "../estado-servidor/tiempo-real.mjs";
import { unaVuelta, estadoNuevo, tocaMirar } from "../estado-servidor/ordenes.mjs";
import { guardarEn, freno, subirConversaciones } from "../estado-servidor/conversaciones.mjs";
import { tocaLeer, esperaDe, RESPALDO } from "../docs/js/tiempo-real-datos.js";

const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
const hasta = async (algo, ms = 3000) => { for (let van = 0; !algo(); van += 20) { assert.ok(van < ms, "no pasó a tiempo"); await dormir(20); } };

test("despertador: un toque sin nadie durmiendo no se pierde", async () => {
  const d = despertador();
  assert.equal(await d.esperar(10), false);
  d.tocar();
  assert.equal(await d.esperar(10_000), true);
  setTimeout(() => d.tocar(), 10);
  assert.equal(await d.esperar(10_000), true);
});

function falso({ unir = "ok", latir = true } = {}) {
  const hechos = [];
  class Socket {
    constructor(url) { this.url = url; this.enviado = []; this.cerrado = false; hechos.push(this); setTimeout(() => this.onopen?.(), 0); }
    send(t) {
      const m = JSON.parse(t);
      this.enviado.push(m);
      if (m.event === "phx_join" && unir) setTimeout(() => this.llega({ topic: m.topic, event: "phx_reply", ref: m.ref, payload: { status: unir } }), 0);
      if (m.event === "heartbeat" && latir) setTimeout(() => this.llega({ topic: "phoenix", event: "phx_reply", ref: m.ref, payload: { status: "ok" } }), 0);
    }
    llega(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
    close() { this.cerrado = true; }
  }
  return { Socket, hechos };
}
const montar = (f, mas = {}) => {
  const avisos = [], registro = [];
  let token = "uno";
  const oido = escucharAvisos({ url: "https://base.falsa", llave: "publica", sesion: async () => ({ token, usuario: "u1" }), alAviso: (a) => avisos.push(a.t), Socket: f.Socket, registrar: (t) => registro.push(t), ...mas });
  return { oido, avisos, registro, renovar: () => (token = "dos") };
};

test("se une al canal privado, pasa cada aviso y renueva la llave", async () => {
  const f = falso(), m = montar(f, { latido: 30 });
  await hasta(() => m.oido.vivo());
  const ws = f.hechos[0], union = ws.enviado[0];
  assert.match(ws.url, /^wss:\/\/base\.falsa\/realtime\/v1\/websocket\?apikey=publica&vsn=1\.0\.0$/);
  assert.equal(union.topic, "realtime:servidor:u1");
  assert.deepEqual([union.payload.config.private, union.payload.access_token], [true, "uno"]);
  ws.llega({ topic: union.topic, event: "broadcast", payload: { event: "cambio", payload: { t: "orden" } } });
  assert.deepEqual(m.avisos, ["unido", "orden"]);
  m.renovar();
  await hasta(() => ws.enviado.some((x) => x.event === "access_token" && x.payload.access_token === "dos"));
  assert.ok(ws.enviado.some((x) => x.event === "heartbeat"));
  m.oido.cerrar();
  assert.equal(m.oido.vivo(), false);
  assert.ok(ws.cerrado);
});

test("sin el SQL no la dejan escuchar: queda sordo, reintenta cada vez más lejos y lo dice una vez", async () => {
  const f = falso({ unir: "error" }), m = montar(f, { reintento: 10, tope: 20 });
  await hasta(() => f.hechos.length >= 3);
  assert.equal(m.oido.vivo(), false);
  assert.equal(m.registro.length, 1);
  assert.deepEqual(m.avisos, []);
  m.oido.cerrar();
});

test("sin respuesta al latido se rehace y avisa que se cortó", async () => {
  const f = falso({ latir: false }), m = montar(f, { latido: 20, reintento: 10 });
  await hasta(() => f.hechos.length >= 2);
  assert.ok(m.avisos.includes("cortado"));
  m.oido.cerrar();
});

test("cerrar a medio conectar no deja nada andando", async () => {
  const f = falso();
  let soltar;
  const oido = escucharAvisos({ url: "https://base.falsa", llave: "p", sesion: () => new Promise((ok) => (soltar = ok)), alAviso: () => {}, Socket: f.Socket });
  oido.cerrar();
  soltar({ token: "uno", usuario: "u1" });
  await dormir(20);
  assert.equal(f.hechos.length, 0);
});

test("órdenes: escuchando y sin nada abierto no se pregunta, salvo aviso o respaldo", () => {
  const estado = { ...estadoNuevo(), miradas: 1000 };
  assert.equal(tocaMirar(estado, { escuchando: false, aviso: false }, 1500), true);
  assert.equal(tocaMirar(estado, { escuchando: true, aviso: false }, 1500), false);
  assert.equal(tocaMirar(estado, { escuchando: true, aviso: true }, 1500), true);
  assert.equal(tocaMirar(estado, { escuchando: true, aviso: false }, 21_000), true);
  assert.equal(tocaMirar({ ...estado, abiertas: 1 }, { escuchando: true, aviso: false }, 1500), true);
});

test("órdenes: sin mirar no se pregunta ni se le dice a las sesiones que la web está", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), "rt-")), rutaSesiones = join(carpeta, "s.json"), pedidos = [];
  await writeFile(rutaSesiones, "{}");
  await unaVuelta({ pedir: async (r, o) => { pedidos.push(`${o?.method ?? "GET"} ${r.split("?")[0]}`); return []; }, estado: { ...estadoNuevo(), completa: Date.now() }, carpeta, rutaSesiones, mirar: false });
  assert.deepEqual(pedidos, []);
  await assert.rejects(import("node:fs/promises").then((fs) => fs.stat(join(carpeta, ".web"))));
});

test("guardar: «leido» va al final y de una ya guardada no se repite la subida de la conversación", async () => {
  const pedidos = [];
  const pedir = async (ruta, o) => pedidos.push([o.method, ruta.split("?")[0], o.body]);
  await guardarEn(pedir, { id: "c", titulo: "t" }, [{ id: "m" }], 10, true);
  await guardarEn(pedir, { id: "c", titulo: "t", hasta: "h" }, [{ id: "m" }], 20, false);
  assert.deepEqual(pedidos.map(([m, r]) => `${m} ${r}`), ["POST conversaciones", "POST conversacion_mensajes", "PATCH conversaciones", "POST conversacion_mensajes", "PATCH conversaciones"]);
  assert.deepEqual(pedidos[2][2], { leido: 10 });
  assert.deepEqual(pedidos[4][2], { titulo: "t", hasta: "h", leido: 20 });
});

test("el freno se pone pasado el tope de una hora y se suelta solo", () => {
  const f = freno(3, 1000);
  for (const t of [1, 2]) f.anotar(t);
  assert.equal(f.puesto(2), false);
  f.anotar(3);
  assert.equal(f.puesto(4), true);
  assert.equal(f.puesto(1004), false);
});

test("un mensaje sube al segundo de escribirse, sin esperar la vuelta de respaldo", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), "rt-conv-")), ruta = join(carpeta, "11111111-1111-1111-1111-111111111111.jsonl");
  const linea = (n, t) => JSON.stringify({ type: "user", uuid: `u${n}`, timestamp: "2026-12-28T00:00:00Z", message: { content: t } }) + "\n";
  await writeFile(ruta, linea(1, "hola"));
  const textos = [];
  const pedir = async (r, o) => { if (r.startsWith("conversacion_mensajes")) textos.push({ cuando: Date.now(), van: o.body.map((m) => m.texto) }); return []; };
  const fin = new AbortController(), corre = subirConversaciones(pedir, { carpeta, cada: 60_000, juntar: 100, secretos: async () => [], parar: fin.signal });
  await hasta(() => textos.length === 1);
  const antes = Date.now();
  await appendFile(ruta, linea(2, "segundo"));
  await appendFile(ruta, linea(3, "tercero"));
  await hasta(() => textos.length === 2);
  assert.deepEqual(textos[1].van, ["segundo", "tercero"]); // juntos
  assert.ok(textos[1].cuando - antes < 2000);
  fin.abort();
  await corre;
});

test("web: cuándo toca leer", () => {
  const ahora = 100_000;
  assert.equal(tocaLeer({ escuchando: false, leida: ahora - 21_000, cada: 20_000 }, ahora), true);
  assert.equal(tocaLeer({ escuchando: true, leida: ahora - 21_000, cada: 20_000 }, ahora), false);
  assert.equal(tocaLeer({ escuchando: true, rancia: true, leida: ahora - 21_000, cada: 20_000 }, ahora), true);
  assert.equal(tocaLeer({ escuchando: true, rancia: true, leida: ahora - 5000, cada: 20_000 }, ahora), false);
  assert.equal(tocaLeer({ escuchando: true, leida: ahora - RESPALDO }, ahora), true);
  assert.deepEqual([esperaDe(0), esperaDe(1), esperaDe(20)], [10_000, 20_000, 300_000]);
});
