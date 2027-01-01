// Paso 343: los bloques listos de la galería. Lo que pide cada uno tiene que ser lo que usa su código, ni más ni menos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { GALERIA, manifiestoDe, nombreLibre } from "../docs/js/galeria-datos.js";
import { revisarManifiesto, LIMITES } from "../docs/js/manifiesto.js";
import { PAGINAS, bloquesDe, conSolo, vistaDePagina } from "../docs/js/galeria-paginas-datos.js";
import { limpiarSecciones, topeDeVista } from "../docs/js/vista-carpeta.js";

const carpeta = new URL("../docs/bloques/galeria/", import.meta.url);
test("cada bloque de la galería se puede guardar y pide justo lo que usa", () => {
  assert.deepEqual(readdirSync(carpeta).sort(), GALERIA.map((b) => b.id + ".js").sort());
  for (const b of GALERIA) {
    const codigo = readFileSync(new URL(b.id + ".js", carpeta), "utf8");
    assert.ok(revisarManifiesto(manifiestoDe(b)).ok, b.id);
    assert.ok(Buffer.byteLength(codigo) <= LIMITES.codigo, b.id);
    const usa = [...codigo.matchAll(/centro\.(leer|cambiar|anotar)\("(nodos:|registros:)?(\w+)"/g)]
      .map(([, op, que, cual]) => (op === "leer" ? `leer:${que}${cual}` : `${op}:${op === "anotar" ? "registros" : "nodos"}:${cual}`));
    if (codigo.includes('data-formulario="categoria:$')) usa.push("anotar:registros:gasto"); // ponerle categoría a un gasto pide lo mismo que anotarlo
    // Lo que la web hace por el bloque con un botón: cada uno pide lo mismo que escribirlo.
    for (const [boton, ...pide] of [["crear-cuenta:", "crear:nodos:cuenta"], ["apartar:", "anotar:registros:transferencia", "cambiar:nodos:objetivo"], ["usar-ahorro:", "anotar:registros:transferencia", "cambiar:nodos:objetivo"], ["objetivo-ahorro", "crear:nodos:objetivo"], ["marcar:", "anotar:registros:habito"], ["entreno:", "anotar:registros:habito"], ["terminar:", "anotar:registros:medida", "anotar:registros:habito"], ["pesada:", "anotar:registros:medida"], ["borrar-pesada:", "anotar:registros:medida"], ["nuevo-ejercicio:", "leer:nodos:ejercicio"], ["objetivo-peso", "leer:nodos:objetivo"], ["dia:", "leer:registros:comida"], ["metas:", "anotar:registros:comida"], ["comer:", "anotar:registros:comida", "anotar:registros:habito"], ["borrar-comida:", "anotar:registros:comida"], ["comprar:", "cambiar:nodos:alimento"]])
      if (codigo.includes(`data-formulario="${boton}`) || codigo.includes(`formulario: "${boton}`)) usa.push(...pide);
    if (codigo.includes("centro.semana(")) usa.push("leer:nodos:evento", "leer:nodos:tarea");
    // La agenda por horas: lee lo de hoy, y el arrastre (data-agenda) lo mueve la web con esos permisos.
    if (codigo.includes("centro.plan(")) usa.push("leer:nodos:evento", "leer:nodos:tarea", "leer:nodos:habito", "leer:registros:habito", "cambiar:nodos:tarea", "anotar:registros:habito");
    if (codigo.includes("centro.productividad(")) usa.push(...["tarea", "proyecto", "topico", "ramo", "area", "objetivo"].map((t) => "leer:nodos:" + t), "cambiar:nodos:tarea",
      ...(codigo.includes("prod-agregar:") ? ["crear:nodos:tarea"] : []),
      ...(codigo.includes("prod-cerrar:") ? ["cambiar:nodos:proyecto", "cambiar:nodos:area"] : []));
    if (codigo.includes("centro.agenda(")) usa.push("leer:nodos:evento", "leer:nodos:tarea", ...(codigo.includes("data-agenda=") ? ["cambiar:nodos:evento", "cambiar:nodos:tarea"] : []));
    if (codigo.includes('data-formulario="hecha:') && b.permisos.includes("leer:nodos:tarea")) usa.push("cambiar:nodos:tarea");
    if (codigo.includes('data-formulario="riego:')) usa.push("anotar:registros:riego");
    assert.deepEqual([...new Set(usa)].sort(), [...b.permisos].sort(), b.id);
  }
});
test("la copia no repite nombre", () => {
  assert.equal(nombreLibre("Gastos", []), "Gastos");
  assert.equal(nombreLibre("Gastos", ["Gastos", "Gastos 2"]), "Gastos 3");
});

// Cada bloque corre aquí con un `centro` de mentira y la hora de Santiago, que es donde se corrían las fechas.
process.env.TZ = "America/Santiago";
async function correr(id, datos) {
  const x = { dibujo: "", escrito: [] };
  const centro = { leer: async (p) => datos[p] ?? [], dibujar: (h) => { x.dibujo = h; }, alCambiar() {}, alTocar: (f) => { x.tocar = f; },
    cambiar: async (...a) => { x.escrito.push(a); }, anotar: async (...a) => { x.escrito.push(a); } };
  await new (Object.getPrototypeOf(async () => {}).constructor)("centro", readFileSync(new URL(id + ".js", carpeta), "utf8"))(centro);
  return x;
}
const hoy = () => new Date().toLocaleDateString("sv-SE");
const mas = (n) => new Date(Date.parse(hoy() + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const sinHora = (n) => mas(n) + "T00:00:00+00:00"; // así guarda la base un día sin hora

test("lo de hoy sin hora no sale como atrasado, y una tarea repetitiva salta en vez de cerrarse", async () => {
  const b = await correr("tareas-de-la-semana", { "nodos:tarea": [{ ref: "c1", titulo: "Regar", estado: "Por hacer", fecha: sinHora(0), props: { repeticion: "Semanal" } }] });
  assert.match(b.dibujo, />Hoy</);
  assert.doesNotMatch(b.dibujo, /Atrasadas/);
  await b.tocar("hecha", "c1");
  assert.deepEqual(b.escrito, [["tarea", "c1", { fecha: mas(7) + "T00:00:00.000Z" }]]);
});
test("lo que se repite sale en su próxima vez", async () => {
  const b = await correr("lo-que-viene", { "nodos:evento": [{ ref: "c1", titulo: "Clase", fecha: sinHora(-13), props: { repite: "Cada semana" } }, { ref: "c2", titulo: "Terminada", fecha: sinHora(-13), props: { repite: "Cada semana", repite_hasta: mas(-6) } }] });
  assert.match(b.dibujo, /<b>1<small>día<\/small><\/b><div><span>Clase/);
  assert.doesNotMatch(b.dibujo, /Terminada/);
});
test("la racha respeta las veces al día y los días que tocan", async () => {
  const dias = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"], nombre = (n) => dias[(new Date(mas(n) + "T12:00:00Z").getUTCDay() + 6) % 7];
  const marca = (ref, n) => ({ ref, dia: mas(n) });
  const b = await correr("rachas-de-habitos", {
    "nodos:habito": [{ ref: "c1", titulo: "Agua", props: { veces: 2 } }, { ref: "c2", titulo: "Gimnasio", props: { dias: `${nombre(0)} y ${nombre(-2)}` } }],
    "registros:habito": [marca("c1", 0), marca("c1", -1), marca("c1", -1), marca("c2", -2), marca("c2", -7)],
  });
  assert.match(b.dibujo, /Agua<\/span><b>1<small>día<\/small><\/b><button[^>]*>Marcar 1\/2</);
  assert.match(b.dibujo, /Gimnasio<\/span><b>2<small>días/);
});

test("cada página lista usa bloques que existen, sin repetir, y su vista se guarda entera", () => {
  assert.equal(new Set(PAGINAS.map((p) => p.id)).size, PAGINAS.length);
  for (const p of PAGINAS) {
    const ids = p.bloques.map(([id]) => id);
    assert.equal(new Set(ids).size, ids.length, p.id);
    assert.ok(bloquesDe(p).every(Boolean), p.id);
    const vista = vistaDePagina(p, ids.map((_, i) => "b" + i));
    assert.deepEqual(limpiarSecciones(vista), vista, p.id);
    assert.equal(topeDeVista(vista), null, p.id);
  }
});

test("elegir qué bloques traer: en su orden, sin huecos y sin tocar la página original", () => {
  const p = PAGINAS[0], ids = p.bloques.map(([id]) => id);
  assert.deepEqual(conSolo(p, ids).bloques, p.bloques);
  assert.deepEqual(conSolo(p, [ids[2], ids[0], ids[1]]).bloques, [[ids[0], 2, 2], [ids[1], 2, 2], [ids[2], 4, 2]]);
  assert.deepEqual(conSolo(p, []).bloques, []);
  assert.equal(p.bloques[2][1], 2);
});
