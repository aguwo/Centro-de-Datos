// Paso 281: lo que la vista Historial entiende de cada cambio (historial-datos.js), con datos de ejemplo.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  valorCorto, queCambio, describir, frase, sesionDelToken, nombreDeQuien, sePuedeNombrar, limpiarNombre,
  nombreDelDia, agruparPorDia, categoriaDe, resultadoDeDeshacer,
  sesionDeTrabajo, paraDeshacer, estanDeshechos, conflictosReales, borradoConClave, sinLoQueChoca, resumenDeGrupo, nombreDeGrupo,
} from "../docs/js/historial-datos.js";

test("valorCorto: vacío, sí/no, fechas sin hora y textos largos cortados", () => {
  assert.equal(valorCorto(null), "vacío");
  assert.equal(valorCorto(""), "vacío");
  assert.equal(valorCorto(true), "sí");
  assert.equal(valorCorto(3), "3");
  assert.equal(valorCorto("2026-12-05"), "5/12/2026");
  assert.equal(valorCorto("2026-12-05T00:00:00+00:00"), "5/12/2026");
  const largo = valorCorto("a".repeat(80));
  assert.ok(largo.length <= 40 && largo.endsWith("…"));
});

test("queCambio: solo lo que cambió, con nombres para personas", () => {
  const e = { tabla: "nodos", accion: "editar",
    antes: { titulo: "A", contenido: "x", padre_id: "1", actualizado_en: "t1", props: { prioridad: "baja", lugar: "casa" } },
    despues: { titulo: "B", contenido: "y", padre_id: "2", actualizado_en: "t2", props: { prioridad: "alta", lugar: "casa" } } };
  assert.deepEqual(queCambio(e), ["título: A → B", "cambió las notas", "la cambió de carpeta", "prioridad: baja → alta"]);
  // Al crear o borrar no hay antes y después: lo dice el verbo.
  assert.deepEqual(queCambio({ tabla: "nodos", accion: "crear", antes: null, despues: { titulo: "A" } }), []);
});

test("describir: verbo según la acción y la tabla", () => {
  assert.deepEqual(describir({ tabla: "nodos", accion: "archivar", titulo: "Pan" }), { verbo: "archivó", objeto: "Pan" });
  assert.equal(describir({ tabla: "nodos", accion: "desarchivar", titulo: "Pan" }).verbo, "sacó del archivo");
  assert.equal(describir({ tabla: "registros", accion: "crear", titulo: "Peso" }).verbo, "anotó un registro en");
  const titulos = { n2: "Leche" };
  const c = describir({ tabla: "conexiones", accion: "conectar", titulo: "Pan", nodo_id: "n1", otro_id: "n2", despues: { relacion: "va_con" } },
    (id) => titulos[id] ?? null);
  assert.deepEqual(c, { verbo: "conectó", objeto: "Pan", con: "Leche (va con)" });
  assert.equal(describir({ tabla: "nodos", accion: "editar", titulo: "Pan", deshace: 7 }).verbo, "deshizo un cambio en");
  assert.equal(describir({ tabla: "nodos", accion: "borrar", titulo: null, nodo_id: "x" }).objeto, "algo que ya no existe");
  assert.equal(frase({ tabla: "nodos", accion: "editar", titulo: "Pan", antes: { estado: "Por hacer" }, despues: { estado: "Hecho" } }),
    "Editó «Pan»: estado: Por hacer → Hecho");
});

test("sesionDelToken: lee session_id del token y no se cae con basura", () => {
  const parte = Buffer.from(JSON.stringify({ sub: "u", session_id: "abc-123" })).toString("base64url");
  assert.equal(sesionDelToken(`x.${parte}.y`), "abc-123");
  assert.equal(sesionDelToken("no es token"), null);
  assert.equal(sesionDelToken(null), null);
});

test("nombreDeQuien: nombre puesto, esta sesión, web, conector, sistema y otra cuenta", () => {
  const nombres = new Map([["cliente:claude-ai", "Claude.ai"]]);
  const ctx = { nombres, miSesion: "s1", yo: "u1", nombreDe: (id) => (id === "u2" ? "Ana" : "alguien") };
  assert.equal(nombreDeQuien({ quien: "cliente:claude-ai", autor_id: "u1" }, ctx), "Claude.ai");
  assert.equal(nombreDeQuien({ quien: "sesion:s1", canal: "web", autor_id: "u1" }, ctx), "Esta sesión");
  assert.equal(nombreDeQuien({ quien: "sesion:abcdef99", canal: "web", autor_id: "u1" }, ctx), "Web · abcdef");
  assert.equal(nombreDeQuien({ quien: "cliente:zz9876543", canal: "mcp", autor_id: "u1" }, ctx), "IA por el conector · zz9876");
  assert.equal(nombreDeQuien({ quien: "sistema" }, ctx), "Sistema");
  assert.equal(nombreDeQuien({ quien: null }, ctx), "Sin dato");
  assert.equal(nombreDeQuien({ quien: "sesion:otra", autor_id: "u2" }, ctx), "Ana");
  assert.ok(sePuedeNombrar({ quien: "cliente:x", autor_id: "u1" }, "u1"));
  assert.ok(!sePuedeNombrar({ quien: "sistema" }, "u1"));
  assert.ok(!sePuedeNombrar({ quien: "sesion:x", autor_id: "u2" }, "u1"));
});

test("limpiarNombre: de 1 a 60 letras, sin espacios de más", () => {
  assert.equal(limpiarNombre("  Mi   PC "), "Mi PC");
  assert.equal(limpiarNombre("   "), null);
  assert.equal(limpiarNombre("a".repeat(61)), null);
});

test("agruparPorDia: Hoy, Ayer y la fecha, en orden", () => {
  const ahora = new Date(2026, 11, 15, 12, 0);
  const e = (d) => ({ cuando: d.toISOString() });
  const grupos = agruparPorDia([e(new Date(2026, 11, 15, 10)), e(new Date(2026, 11, 15, 8)), e(new Date(2026, 11, 14, 22)), e(new Date(2026, 11, 3, 9))], ahora);
  assert.deepEqual(grupos.map((g) => [g.dia, g.entradas.length]), [["Hoy", 2], ["Ayer", 1], [nombreDelDia(new Date(2026, 11, 3), ahora), 1]]);
  assert.match(nombreDelDia(new Date(2026, 11, 3), ahora), /^3 dic$/);
  assert.match(nombreDelDia(new Date(2025, 0, 3), ahora), /2025/);
});

test("categoriaDe: la del cambio o, si no la guarda, la de la cosa hoy", () => {
  const tipoPorId = (id) => ({ t1: "tarea" })[id] ?? null, claveDeNodo = (id) => ({ n1: "nota" })[id] ?? null;
  assert.equal(categoriaDe({ tabla: "nodos", nodo_id: "n1", despues: { tipo_id: "t1" } }, tipoPorId, claveDeNodo), "tarea");
  assert.equal(categoriaDe({ tabla: "nodos", nodo_id: "n1", antes: { titulo: "a" }, despues: { titulo: "b" } }, tipoPorId, claveDeNodo), "nota");
  assert.equal(categoriaDe({ tabla: "registros", nodo_id: "zz" }, tipoPorId, claveDeNodo), null);
});

test("resultadoDeDeshacer: conflicto, listo y avisos", () => {
  const c = resultadoDeDeshacer({ ok: false, deshechos: 0, conflictos: [{ id: 9, titulo: "Pan" }], mensaje: "Alguien cambió esto después." });
  assert.equal(c.ok, false);
  assert.equal(c.conflicto, true);
  assert.equal(c.conflictos.length, 1);
  const r = resultadoDeDeshacer({ ok: true, deshechos: 1, conflictos: [], saltados: [{ titulo: "Clave", motivo: "claves tapadas", campos: ["props"] }] });
  assert.equal(r.ok, true);
  assert.match(r.texto, /^Listo, se deshizo\. «Clave»: no vuelve propiedades/);
  assert.equal(resultadoDeDeshacer({ ok: true, deshechos: 0, saltados: [{ titulo: "X", motivo: "ya existe" }] }).texto, "No había nada que deshacer. «X» ya estaba de vuelta");
  assert.equal(resultadoDeDeshacer(null).ok, false);
});

// Paso 282: deshacer en grupo.
const t = (min) => new Date(Date.UTC(2026, 11, 15, 12, 0) + min * 60000).toISOString();
test("sesionDeTrabajo: el mismo quién sin pausas de más de 30 minutos, hacia atrás y hacia adelante", () => {
  const es = [
    { id: 1, quien: "cliente:a", cuando: t(0) },
    { id: 2, quien: "cliente:a", cuando: t(50) },   // pausa de 50: empieza otra sesión
    { id: 3, quien: "sesion:b", cuando: t(55) },    // otro quién: no cuenta ni corta
    { id: 4, quien: "cliente:a", cuando: t(70) },
    { id: 5, quien: "cliente:a", cuando: t(100) },  // 30 justos: sigue
    { id: 6, quien: "cliente:a", cuando: t(200) },
  ];
  assert.deepEqual(sesionDeTrabajo(es, es[3]).map((e) => e.id), [2, 4, 5]);
  assert.deepEqual(sesionDeTrabajo(es, es[0]).map((e) => e.id), [1]);
  assert.deepEqual(sesionDeTrabajo(es, es[5]).map((e) => e.id), [6]);
  assert.deepEqual(sesionDeTrabajo(es, { id: 99, quien: "cliente:a" }), []);
});

test("paraDeshacer: sin lo ya deshecho ni los deshacer, del más nuevo al más viejo", () => {
  const es = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4, deshace: 2 }, { id: 5 }];
  assert.deepEqual(paraDeshacer(es).map((e) => e.id), [5, 3, 1]);
  // 5 lo deshizo un cambio de fuera del grupo
  assert.deepEqual(paraDeshacer(es, [{ id: 9, deshace: 5 }]).map((e) => e.id), [3, 1]);
  assert.deepEqual(paraDeshacer([]), []);
});

test("estanDeshechos: un rehacer (deshacer el deshacer) deja el cambio aplicado otra vez", () => {
  const es = [{ id: 10 }, { id: 11 }];
  // 12 deshizo 10; 13 deshizo 12 (rehacer): 10 vuelve a estar aplicado y 12 queda deshecho
  const fuera = estanDeshechos(es, [{ id: 12, deshace: 10 }, { id: 13, deshace: 12 }]);
  assert.equal(fuera.has(10), false);
  assert.equal(fuera.has(12), true);
  assert.deepEqual(paraDeshacer(es, [{ id: 12, deshace: 10 }, { id: 13, deshace: 12 }]).map((e) => e.id), [11, 10]);
  // y un tercer deshacer (14 deshace 13) lo vuelve a dejar deshecho
  assert.deepEqual(paraDeshacer(es, [{ id: 12, deshace: 10 }, { id: 13, deshace: 12 }, { id: 14, deshace: 13 }]).map((e) => e.id), [11]);
});

test("conflictosReales: lo del propio grupo (ya deshecho o sus deshacer) no es de otro", () => {
  // fila X: el grupo editó 10 y 11; 11 se deshizo con 12. Al deshacer [10], deshacer() avisa de 11 y 12, y de 20 (otro)
  const conflictos = [{ id: 11, tabla: "nodos", fila: "x" }, { id: 12, tabla: "nodos", fila: "x" }, { id: 20, tabla: "nodos", fila: "y" }];
  assert.deepEqual(conflictosReales(conflictos, new Set([10, 11, 12])).map((c) => c.id), [20]);
  assert.deepEqual(conflictosReales(undefined, new Set()), []);
});

test("borradoConClave: solo un borrado cuyo antes tiene un campo tapado", () => {
  assert.equal(borradoConClave({ antes: { contenido: "[clave quitada]" }, despues: null, tapados: ["contenido"] }), true);
  assert.equal(borradoConClave({ antes: { titulo: "a" }, despues: null, tapados: ["contenido"] }), false);
  assert.equal(borradoConClave({ antes: { contenido: "x" }, despues: { contenido: "y" }, tapados: ["contenido"] }), false);
  assert.equal(borradoConClave({ antes: null, despues: { titulo: "a" } }), false);
});

test("sinLoQueChoca: saca todos los cambios de una fila que alguien tocó después", () => {
  const es = [
    { id: 1, tabla: "nodos", fila: "a" }, { id: 2, tabla: "nodos", fila: "b" },
    { id: 3, tabla: "nodos", fila: "a" }, { id: 4, tabla: "conexiones", fila: "a" },
  ];
  assert.deepEqual(sinLoQueChoca(es, [{ id: 9, tabla: "nodos", fila: "a" }]).map((e) => e.id), [2, 4]);
  assert.deepEqual(sinLoQueChoca(es, []).map((e) => e.id), [1, 2, 3, 4]);
  assert.deepEqual(sinLoQueChoca(es, undefined).length, 4);
});

test("resumenDeGrupo y nombreDeGrupo: textos de la pregunta", () => {
  assert.equal(resumenDeGrupo([{ nodo_id: "x" }]), "1 cambio");
  assert.equal(resumenDeGrupo([{ nodo_id: "x" }, { nodo_id: "x" }]), "2 cambios");
  assert.equal(resumenDeGrupo([{ nodo_id: "x" }, { nodo_id: "y" }, { tabla: "disposiciones", fila: "hoy" }]), "3 cambios en 3 cosas");
  assert.equal(nombreDeGrupo({ conversacion: "brief-15" }), "toda la conversación «brief-15»");
  assert.equal(nombreDeGrupo({ tanda: 123 }), "toda esta acción");
  assert.equal(nombreDeGrupo({ sesion: "Claude" }), "todo lo de esa sesión de trabajo (Claude)");
});
