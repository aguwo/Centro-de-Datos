import { test } from "node:test";
import assert from "node:assert/strict";
import { nombreDelMes, fechaDeFoto, duracionDicha, paraVarias } from "../docs/js/fotos-datos.js";

test("Galería: meses, hora de donde se sacó y lo unido a un nodo", () => {
  assert.equal(nombreDelMes("2026-03-01", new Date("2026-12-30")), "Marzo");
  assert.equal(nombreDelMes("2025-03-01", new Date("2026-12-30")), "Marzo 2025");
  assert.match(fechaDeFoto({ fecha: "2026-03-05T12:00:00Z", desfase: -3 }), /5 de marzo de 2026.*09:00/);
  assert.equal(duracionDicha(62_000), "1:02");
  assert.deepEqual(paraVarias([{ clase: "persona", immich_id: "a" }, { clase: "lugar", immich_id: "Talcahuano" }, { clase: "foto", immich_id: "f", quitado: true }]), { personas: ["a"], ciudades: ["Talcahuano"], fotos: [] });
});
