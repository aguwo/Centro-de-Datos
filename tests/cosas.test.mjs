import { test } from "node:test";
import assert from "node:assert/strict";
import { claseDeCosa, esSeguible, partirCosas } from "../docs/js/cosas.js";
import { avanceDe, estadoDePlan } from "../docs/js/avance-datos.js";
import { pendientesDe } from "../docs/js/pendientes-datos.js";

// La línea real del paso 8 del plan de los bloques (25-dic).
const PASO8 = "falta pasar a programados los demás bloques fijos (en Finanzas se pasó solo «Suscripciones este mes», antes la caja necesita menú de una cosa, formularios y período compartido: inventario en el PR)";
const plan = (estado, { hito = "PR unido y publicado; lo confirma Agustín", extra = "" } = {}) => `${extra}## Pasos\n1. Uno\n\n## Hitos\n- Paso 1: ${hito}\n\n## Avance\n- Paso 1: Uno | estado: ${estado}`;
const va = (contenido) => avanceDe({ planId: "p", pasos: ["Uno"], contenido, encargos: [] });

test("de quién es cada cosa", () => {
  for (const x of ["que confirmes si quedó listo", "activar los avisos en el celular", "que Agustín active los avisos", "probar en el celular", "correr sistema/encargos/instalar.sh"]) assert.equal(claseDeCosa(x), "el", x);
  assert.equal(claseDeCosa("reiniciar estado-servidor.service"), "reinicio");
  assert.equal(claseDeCosa("reiniciar claude-remote.service"), "el"); // nunca con botón
  assert.equal(claseDeCosa("instalar el cambio del cerebro", true), "reinicio");
  for (const x of ["pasar a programados los demás bloques fijos", "hacer 1 PR", "esperar que se publique en la web", "comprobar el PR #3"]) assert.equal(claseDeCosa(x), "trabajo", x);
  assert.equal(esSeguible("pasar a programados los bloques"), true);
  assert.equal(esSeguible("esperar que se publique en la web"), false);
});

test("las comas dentro de paréntesis no parten la cosa", () => {
  assert.equal(partirCosas(PASO8.slice(6)).length, 1);
  assert.deepEqual(partirCosas("unir el PR #3, reiniciar martita.service y probar la voz."), ["unir el PR #3", "reiniciar martita.service", "probar la voz"]);
});

test("con trabajo pendiente no hay «Marcar hecho»: se ve qué falta y se puede seguir", () => {
  const a = va(plan(PASO8));
  const p = a.pasos[0];
  assert.equal(p.marcar, false);
  assert.equal(p.toca, null);
  assert.equal(p.pendientes.length, 1);
  assert.equal(a.comenzar?.seguir, true);
  assert.equal(estadoDePlan({ planId: "p", pasos: ["Uno"], contenido: plan(PASO8), aprobado: true }).estado, "espera");
});

test("lo anotado como «aplicar» o «publicar» conserva su botón", () => {
  assert.equal(va(plan("falta aplicar el SQL 0060")).pasos[0].toca.pedido, "aplica el SQL");
  assert.equal(va(plan("falta publicar el conector")).pasos[0].marcar, false);
});

test("lo que hace él expresamente sí se marca", () => {
  for (const estado of ["falta activar los avisos en el celular", "falta que confirmes si quedó listo"]) {
    const p = va(plan(estado)).pasos[0];
    assert.equal(p.marcar, true, estado);
    assert.equal(p.toca.marcar, true);
  }
});

test("trabajo y algo suyo: sale lo suyo, sin botón de marcar", () => {
  const p = va(plan("falta escribir la parte dos, probar la voz")).pasos[0];
  assert.equal(p.marcar, false);
  assert.equal(p.toca.tipo, "hacer");
  assert.deepEqual(p.pendientes, ["Escribir la parte dos"]);
});

test("trabajo y algo suyo se puede seguir; «unir» sin campo PR tiene su botón", () => {
  const a = va(plan("falta hacer la parte dos, que Agustín active los avisos"));
  assert.equal(a.comenzar?.numero, 1);
  assert.equal(va(plan("falta unir el PR #70")).pasos[0].toca.pr, 70);
  assert.equal(va(plan("falta comprobar que ande", { hito: "lo confirma Agustín" })).pasos[0].toca?.tipo !== undefined, true);
});

// Las mismas frases se prueban en el cerebro (test/decisiones.test.mjs).
test("qué se puede seguir con un encargo", () => {
  for (const x of ["que quede documentado", "correr las pruebas", "rehacer el PR #3 que se cerró sin unir", "pasar el resto"]) assert.equal(esSeguible(x), true, x);
  for (const x of ["que confirmes si quedó listo", "que Agustín active los avisos", "reiniciar martita.service", "correr sistema/encargos/instalar.sh", "unir el PR #3", "comprar el dominio"]) assert.equal(esSeguible(x), false, x);
});

test("un reinicio se pide con botón y no se marca", () => {
  const p = va(plan("falta reiniciar estado-servidor.service, pasar el resto")).pasos[0];
  assert.equal(p.marcar, false);
  assert.equal(p.toca.tipo, "reiniciar");
  assert.deepEqual(p.toca.servicios, ["estado-servidor"]);
});

test("la línea real de «abrirlo a las demás cuentas»: reinicio con botón, sin marcar", () => {
  const p = va(plan("falta comprar el dominio en Cloudflare, decidir si las demás cuentas pueden subir video, reiniciar archivos.service, abrir el túnel y medir una subida grande, poner la dirección en la web con otro PR", { hito: "servicio cloudflared reiniciado" })).pasos[0];
  assert.equal(p.marcar, false);
  assert.deepEqual(p.toca.servicios, ["archivos"]);
  assert.match(p.toca.por, /comprar el dominio.*decidir/);
  assert.equal(p.pendientes.length, 2);
});

test("lo que queda por decidir sale en «Te toca», solo de planes aprobados", () => {
  const contenido = plan("terminado", { extra: "## Propuestas\n- Que parta sola. Motivo: hoy pide un sí (tema: permisos; paso: 1)\n\n## Preguntas abiertas\n- ¿Cuál dominio?\n\n" });
  const datos = (aprobado) => ({ planes: [{ id: "p", titulo: "Plan 2026-12-24: gestor", pasos: ["Uno"], contenido, aprobado }], va: [estadoDePlan({ planId: "p", pasos: ["Uno"], contenido, aprobado })] });
  const lista = pendientesDe(datos(true));
  assert.equal(lista.length, 1);
  assert.equal(lista[0].tipo, "decidir");
  assert.equal(lista[0].que, "Que parta sola.");
  assert.match(lista[0].detalle, /1 más/);
  assert.equal(datos(true).va[0].estado, "toca");
  assert.equal(pendientesDe(datos(false)).length, 0);
});
