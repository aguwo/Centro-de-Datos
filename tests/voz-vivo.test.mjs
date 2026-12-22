// Paso 286: la voz en vivo sin navegador: qué se manda y cuándo. Lo delicado es «reproducido» y «Cortar».
import { test } from "node:test";
import assert from "node:assert/strict";
import { crearVozVivo, rotulo, ayudaDe } from "../docs/js/voz-vivo.js";
import { crearTramador, TRAMA } from "../docs/js/voz-micro.js";

function montar(opciones) {
  const enviado = [], sonando = [];
  let ws, hora = 1000;
  const voz = crearVozVivo({
    abrirSocket: () => (ws = { readyState: 1, send: (d) => enviado.push(typeof d === "string" ? JSON.parse(d).tipo : d), close: () => {} }),
    parlante: { tocar: (_b, _hz, fin) => sonando.push(fin), parar: () => { sonando.length = 0; } },
    ahora: () => hora,
  });
  const cortes = [];
  voz.conectar("t", (...a) => cortes.push(a), opciones);
  ws.onopen();
  const llega = (o) => ws.onmessage({ data: o instanceof ArrayBuffer ? o : JSON.stringify(o) });
  return { voz, enviado, sonando, llega, cortes, ws: () => ws, avanzar: (ms) => { hora += ms; } };
}

test("al abrir despierta y muestra lo que dice el servidor", () => {
  const m = montar();
  assert.deepEqual(m.enviado, ["interrumpible", "despertar"]);
  m.llega({ tipo: "estado", estado: "escuchando" });
  m.llega({ tipo: "oi", texto: "hola" });
  m.llega({ tipo: "dijo", texto: "Hola, Sujeto." });
  assert.equal(m.voz.estado.fase, "escuchando");
  assert.equal(m.voz.estado.oi, "hola");
  assert.equal(m.voz.estado.dijo, "Hola, Sujeto.");
});

test("«reproducido» solo cuando llegó fin_audio y ya sonó todo", () => {
  const m = montar();
  m.llega({ tipo: "audio", frecuencia: 22050 });
  m.llega(new ArrayBuffer(4));
  m.sonando.shift()(); // terminó el primer trozo, pero puede venir más
  assert.ok(!m.enviado.includes("reproducido"));
  m.llega(new ArrayBuffer(4));
  m.llega({ tipo: "fin_audio" });
  assert.ok(!m.enviado.includes("reproducido"));
  m.sonando.shift()();
  assert.equal(m.enviado.filter((x) => x === "reproducido").length, 1);
});

test("el micrófono no se manda mientras ella suena; en silencio van tramas calladas", () => {
  const m = montar(), trama = new ArrayBuffer(640);
  m.voz.trama(trama);
  assert.equal(m.enviado.at(-1), trama);
  m.voz.silenciar();
  m.voz.trama(trama);
  assert.notEqual(m.enviado.at(-1), trama);
  assert.equal(m.enviado.at(-1).byteLength, 640);
  m.llega(new ArrayBuffer(4));
  const antes = m.enviado.length;
  m.voz.trama(trama);
  assert.equal(m.enviado.length, antes);
});

test("cortar: no dice «reproducido», duerme y despierta, y bota lo que venía en camino", () => {
  const m = montar();
  m.llega({ tipo: "estado", estado: "hablando" });
  m.llega(new ArrayBuffer(4));
  const viejo = m.sonando[0];
  m.voz.cortar();
  assert.deepEqual(m.enviado.slice(-2), ["dormir", "despertar"]);
  m.llega(new ArrayBuffer(4));
  m.llega({ tipo: "encargo", encargo: "algo", ms: 60000, vigencia: 60000 });
  m.llega({ tipo: "fin_audio" });
  viejo();
  assert.equal(m.sonando.length, 0);
  assert.equal(m.voz.estado.encargo, null);
  assert.ok(!m.enviado.includes("reproducido"));
  m.llega({ tipo: "estado", estado: "durmiendo" });
  m.llega({ tipo: "estado", estado: "escuchando" });
  m.llega(new ArrayBuffer(4));
  assert.equal(m.sonando.length, 1);
  assert.equal(m.voz.estado.fase, "escuchando");
});

test("el encargo cuenta 60 s desde que termina de leerlo", () => {
  const m = montar();
  m.llega({ tipo: "encargo", encargo: "Revisa el disco", ms: 68000, vigencia: 60000 });
  assert.equal(m.voz.quedan(), 60);
  m.avanzar(18000);
  assert.equal(m.voz.quedan(), 50);
  m.avanzar(60000);
  assert.equal(m.voz.quedan(), 0);
  m.llega({ tipo: "encargo", encargo: null });
  assert.equal(m.voz.estado.encargo, null);
});

test("si el servidor cierra, avisa con el código; si lo cierras tú, no", () => {
  const m = montar();
  m.ws().onclose({ code: 4000 });
  assert.deepEqual(m.cortes, [[4000, true, "conectando"]]);
  const n = montar(), ws = n.ws();
  n.voz.cerrar();
  ws.onclose({ code: 1000 });
  assert.deepEqual(n.cortes, []);
});

test("los rótulos", () => {
  assert.equal(rotulo({ fase: "escuchando", mudo: true }), "Micrófono en silencio");
  assert.equal(rotulo({ fase: "hablando", mudo: true }), "Hablando");
});

test("el micrófono se convierte a tramas de 20 ms a 16 kHz desde cualquier frecuencia", () => {
  for (const hz of [48000, 44100, 16000]) {
    const tramas = [];
    const tramar = crearTramador(hz, (t) => tramas.push(t));
    for (let i = 0; i < hz; i += 128) tramar(new Float32Array(Math.min(128, hz - i)).fill(0.5));
    assert.ok(tramas.length >= 49 && tramas.length <= 50, `${hz}: ${tramas.length}`);
    assert.ok(tramas.every((t) => t.length === TRAMA && t.every((v) => Math.abs(v - 16384) <= 1)));
  }
});

test("con un micrófono que quita el eco se manda también mientras ella suena, y «cortar» la calla sin decir «reproducido»", () => {
  const m = montar({ interrumpible: true }), trama = new ArrayBuffer(640);
  assert.deepEqual(m.enviado, ["interrumpible", "despertar"]);
  m.llega({ tipo: "estado", estado: "hablando" });
  m.llega(new ArrayBuffer(4)); m.llega(new ArrayBuffer(4));
  m.voz.trama(trama);
  assert.equal(m.enviado.at(-1), trama);
  const viejo = m.sonando[0];
  m.llega({ tipo: "cortar" });
  assert.equal(m.sonando.length, 0);
  viejo(); m.llega({ tipo: "estado", estado: "oyendo" });
  assert.ok(!m.enviado.includes("reproducido"));
  m.llega(new ArrayBuffer(4)); // la respuesta que sigue suena normal
  assert.equal(m.sonando.length, 1);
  m.llega({ tipo: "fin_audio" }); m.sonando.shift()();
  assert.ok(m.enviado.includes("reproducido"));
});

test("le dice al servidor su versión y si se la puede interrumpir, y la pantalla dice cómo callarla", () => {
  for (const si of [true, false]) {
    const enviado = [];
    const ws = { readyState: 1, send: (d) => enviado.push(JSON.parse(d)), close: () => {} };
    const voz = crearVozVivo({ abrirSocket: () => ws, parlante: { tocar() {}, parar() {} }, version: "1.2.3" });
    voz.conectar("t", () => {}, { interrumpible: si });
    ws.onopen();
    assert.deepEqual(enviado[0], { tipo: "interrumpible", si, version: "1.2.3" });
    ws.onmessage({ data: '{"tipo":"estado","estado":"hablando"}' });
    assert.match(ayudaDe(voz.estado), si ? /Háblale encima/ : /Cortar/);
    voz.silenciar();
    assert.match(ayudaDe(voz.estado), /Cortar/, "con el micrófono en silencio no la oiría");
  }
  assert.match(ayudaDe({ fase: "avisando", interrumpible: true }), /Háblale encima/);
  assert.equal(ayudaDe({ fase: "escuchando", interrumpible: true }), "");
});
