// Paso 283 (C2-5): las propiedades propias de cada nodo (propias.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { valorPropio, valoresPropios, esPropia, hayQueMarcar, nombreDeCanal, sinDato, SIN_DATO, PROPIAS } from "../docs/js/propias.js";

const ctx = { nombres: new Map([["sesion:martita1", "Martita"]]), miSesion: "yo1", yo: "u1", nombreDe: () => "Ana",
  conexiones: [{ origen_id: "a", destino_id: "b" }, { origen_id: "c", destino_id: "a" }, { origen_id: "a", destino_id: "a" }] };
const n = { id: "a", contenido: "hola", creado_en: "2026-12-15T19:00:00Z", actualizado_en: "2026-12-15T20:00:00Z",
  creado_quien: "sesion:martita1", creado_canal: "mcp", creado_por: "u1", editado_quien: "sesion:otra99", editado_por: "u1", ediciones: 3, abierto_en: null };

test("los valores salen de las columnas del nodo, con nombres y conexiones del contexto", () => {
  assert.equal(valorPropio(n, "_pp:creado_por", ctx), "Martita");
  assert.equal(valorPropio(n, "_pp:origen", ctx), "IA por el conector");
  assert.equal(valorPropio(n, "_pp:editado_por", ctx), "Sesión · otra99"); // sin canal: no supone el conector
  assert.equal(valorPropio(n, "_pp:ediciones", ctx), 3);
  assert.equal(valorPropio(n, "_pp:largo", ctx), 4);
  assert.equal(valorPropio(n, "_pp:conexiones", ctx), 3); // la que va a sí misma cuenta una vez
  assert.equal(valorPropio({ id: "z" }, "_pp:conexiones", ctx), 0);
  assert.equal(valorPropio(n, "_pp:abierto", ctx), null);
});

test("lo de antes del historial queda sin dato; la edición de la misma sesión usa su canal", () => {
  const viejo = { id: "v", contenido: null, creado_en: "2026-11-01T00:00:00Z", actualizado_en: "2026-11-02T00:00:00Z", ediciones: 0 };
  assert.equal(valorPropio(viejo, "_pp:creado_por", ctx), null);
  assert.equal(valorPropio(viejo, "_pp:ediciones", ctx), null);
  assert.equal(valorPropio(viejo, "_pp:editado", ctx), "2026-11-02T00:00:00Z");
  assert.equal(valorPropio(viejo, "_pp:largo", ctx), 0);
  const web = { ...n, creado_quien: "sesion:abcdef99", creado_canal: "web", editado_quien: "sesion:abcdef99" };
  assert.equal(valorPropio(web, "_pp:editado_por", ctx), "Web · abcdef");
  assert.equal(valorPropio({ ...web, creado_quien: "sesion:yo1", editado_quien: "sesion:yo1" }, "_pp:editado_por", ctx), "Esta sesión");
});

test("claves, canales y cuándo marcar como abierto", () => {
  assert.ok(PROPIAS.every((p) => esPropia(p.clave)));
  assert.equal(esPropia("ediciones"), false);
  assert.deepEqual(Object.keys(valoresPropios(n, ctx)), PROPIAS.map((p) => p.clave));
  assert.equal(nombreDeCanal("web"), "Web");
  assert.equal(nombreDeCanal(null), null);
  const ahora = Date.parse("2026-12-15T20:00:00Z");
  assert.equal(hayQueMarcar(null, ahora), true);
  assert.equal(hayQueMarcar("2026-12-15T19:55:00Z", ahora), false);
  assert.equal(hayQueMarcar("2026-12-15T19:40:00Z", ahora), true);
});

test("sin valor en la ficha: lo nacido con el historial no es «de antes»", () => {
  assert.equal(sinDato({ creado_quien: "sesion:a", ediciones: 0 }, "_pp:editado_por"), "nadie todavía");
  assert.equal(sinDato({ creado_quien: "sesion:a" }, "_pp:abierto"), "ahora, por primera vez");
  assert.equal(sinDato({ creado_quien: "sesion:a" }, "_pp:abierto", true), SIN_DATO); // un lector no la marca
  assert.equal(sinDato({}, "_pp:editado_por"), SIN_DATO);
  assert.equal(sinDato({ creado_quien: "sesion:a", ediciones: 2 }, "_pp:editado_por"), SIN_DATO);
});
