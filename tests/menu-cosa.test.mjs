// Paso 264: el menú de una cosa. Los grupos van siempre en el mismo orden y cada lugar suma lo suyo en su grupo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { enGrupos, opcionesDeFecha, menuDeCosa, menuDeVarias } from "../docs/js/menu-cosa.js";

const nada = () => {};
const hacer = Object.fromEntries(["abrir", "completar", "reabrir", "ponerFecha", "moverA", "quitarHora", "saltarDia", "renombrar", "mover", "conectar",
  "apariencia", "convertir", "dejarDeSer", "copiarNombre", "copiarEnlace", "archivar"].map((k) => [k, nada]));
const tarea = { hoy: "2026-12-09", de: "2026-12-09", tieneFecha: true, tieneEstado: true, puede: true };
const textos = (xs) => xs.map((o) => (o === "-" ? "-" : o.texto));
const op = (texto) => ({ texto, hacer: nada });

test("los grupos se unen con una rayita y los vacíos no dejan hueco", () => {
  assert.deepEqual(textos(enGrupos([op("a")], [], [false, null], undefined, [op("b")])), ["a", "-", "b"]);
  assert.deepEqual(enGrupos([], []), []);
});

test("una tarea: abrir, lo de su categoría, organizar, copiar y archivar al final en rojo", () => {
  const m = menuDeCosa(tarea, hacer);
  assert.deepEqual(textos(m), ["Abrir", "-", "Marcar como hecha", "Fecha", "-", "Cambiar el nombre", "Mover a…", "Conectar con…", "-",
    "Copiar el nombre", "Copiar el enlace", "-", "Archivar"]);
  assert.equal(m.at(-1).peligro, true);
});

test("cada lugar suma lo suyo en su grupo, y «Esta vista» va antes de Archivar", () => {
  const carpeta = { hoy: "2026-12-09", carpeta: true, puede: true };
  const m = menuDeCosa(carpeta, hacer, { abrir: [op("Abrir su página")], organizar: [op("Cortar")], vista: [op("Ajustar la vista…")] });
  assert.deepEqual(textos(m), ["Abrir", "Abrir su página", "-", "Cambiar el nombre", "Mover a…", "Conectar con…", "Ícono y color…", "Convertir en página", "Cortar", "-",
    "Copiar el nombre", "Copiar el enlace", "-", "Ajustar la vista…", "-", "Archivar"]);
  assert.ok(textos(menuDeCosa({ ...carpeta, pagina: true }, hacer)).includes("Dejar de ser página"));
});

test("lo hecho se vuelve a abrir; ya abierta (la ficha) no ofrece «Abrir»", () => {
  const m = textos(menuDeCosa({ ...tarea, hecha: true }, { ...hacer, abrir: null }));
  assert.equal(m[0], "Volver a abrir");
});

test("un lector no ve nada que cambie los datos", () => {
  assert.deepEqual(textos(menuDeCosa({ ...tarea, puede: false }, hacer)), ["Abrir", "-", "Copiar el nombre", "Copiar el enlace"]);
});

test("«Fecha»: hoy, mañana y la próxima semana cuentan desde hoy, y no se ofrece el día que ya tiene", () => {
  const movida = [];
  const f = opcionesDeFecha({ hoy: "2026-12-09", de: "2026-12-09", conHora: true }, { moverA: (d) => movida.push(d), quitarHora: nada });
  assert.deepEqual(textos(f), ["Mañana", "Próxima semana", "Quitar la hora (todo el día)"]);
  f[0].hacer(); f[1].hacer();
  assert.deepEqual(movida, ["2026-12-10", "2026-12-16"]);
  const puesta = [];
  const sin = opcionesDeFecha({ hoy: "2026-12-31", de: null, tieneFecha: true }, { ponerFecha: (d) => puesta.push(d) });
  assert.deepEqual(textos(sin), ["Hoy", "Mañana", "Próxima semana"]);
  sin[1].hacer();
  assert.deepEqual(puesta, ["2027-01-01"]);
  assert.deepEqual(opcionesDeFecha({ hoy: "2026-12-09", de: null }, hacer), [], "sin propiedad de fecha no hay submenú");
});

test("lo que se repite solo salta el día visto, y archivar avisa que son todas las veces", () => {
  const h = { ...tarea, seRepite: true, diaVisto: "2026-12-09" };
  assert.deepEqual(textos(opcionesDeFecha(h, hacer)), ["Saltar solo este día"]);
  assert.deepEqual(opcionesDeFecha({ ...h, diaVisto: undefined }, hacer), []);
  assert.equal(menuDeCosa(h, hacer).at(-1).texto, "Archivar (todas las veces)");
});

test("varias elegidas", () => {
  assert.deepEqual(textos(menuDeVarias({ cuantas: 3, porHacer: 2 }, hacer, { organizar: [op("Cortar")] })),
    ["Marcar 2 como hechas", "-", "Mover a…", "Cortar", "-", "Archivar 3"]);
  assert.deepEqual(menuDeVarias({ cuantas: 3, porHacer: 2, puede: false }, hacer), []);
});

test("un verbo por acción: los nombres viejos no vuelven", () => {
  const carpeta = new URL("../docs/js/", import.meta.url);
  const viejos = /"(✓ )?Marcar hech[ao]"|"Abrir ficha"|"Abrir su ficha"|"Ver su ficha"|"Volver a las de siempre"|texto: "Borrar"|texto: "Renombrar"|"Quitar de la barra"|"Soltar"/;
  for (const a of readdirSync(carpeta).filter((a) => a.endsWith(".js"))) assert.doesNotMatch(readFileSync(new URL(a, carpeta), "utf8"), viejos, a);
});
