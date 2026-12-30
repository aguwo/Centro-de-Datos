// Lo que muestra buscar_nodos (buscar.ts) y cómo lo pide a la base, con datos inventados. El orden lo prueba prueba_buscar.sql.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diferencias, enLineas, plano, tituloCorto, trozoQueCalza, type Calce } from "../supabase/functions/mcp/buscar.ts";
import { crearRepositorio } from "../supabase/functions/mcp/repositorio.ts";
import type { Nodo } from "../supabase/functions/mcp/servidor.ts";

const id = (i: number) => `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`;
const nodo = (i: number, titulo: string, carpeta = "Casa", mas: Partial<Nodo> = {}): Nodo =>
  ({ id: id(i), tipo: "nota", titulo, ruta: `${carpeta} / ${titulo}`, creado_en: "2026-12-01T15:00:00Z", ...mas });
const hallar = (lista: [Nodo, number | null, string[]?][], total: number | null = lista.length) =>
  ({ nodos: lista.map(([n]) => n), calces: new Map<string, Calce>(lista.map(([n, puntaje, faltan = []]) => [n.id, { puntaje, faltan }])), total });

test("una línea por resultado, la carpeta una vez, corta donde deja de calzar y dice cuántos quedaron fuera", () => {
  const l = enLineas(hallar([
    [nodo(1, "Riego del patio", "Casa / Jardín", { contenido: "## Horario\nEl riego parte a las ocho." }), 1.5],
    [nodo(2, "Cuentas", "Casa", { tipo: "tarea", estado: "Por hacer", fecha: "2026-12-20", compartido: true }), 0.9],
    [nodo(3, "Riego por goteo", "Casa / Jardín"), 0.8],
    [nodo(4, "Otra cosa"), 0.2],
  ], 30), "riego");
  assert.deepEqual(l, [
    "Casa / Jardín", "  1. Riego del patio [nota] #00000001", "     «Horario»: El riego parte a las ocho.", "  3. Riego por goteo [nota] #00000003",
    "Casa", "  2. Cuentas [tarea, Por hacer, 2026-12-20, compartido] #00000002",
    "Quedaron fuera 27 que calzan menos: agrega una palabra o usa «dentro».",
  ]);
});

test("sin todas las palabras lo dice; sin nada, también; sin texto no corta", () => {
  const l = enLineas(hallar([[nodo(1, "Encender la tele"), 0.3, ["television"]]]), "encender television");
  assert.equal(l[0], "Nada tiene todas las palabras. Lo más cercano:");
  assert.match(l[2], /\(sin «television»\) #00000001$/);
  assert.match(enLineas(hallar([]), "zzz")[0], /^Nada calza con «zzz»/);
  assert.deepEqual(enLineas(hallar([[nodo(1, "A"), null], [nodo(2, "B"), null]], 5)), ["Casa", "  1. A [nota] #00000001", "  2. B [nota] #00000002", "Hay 3 más: sube limite o acota."]);
});

test("el título se corta antes de «Detalle» y una nota larga dice cuánto pesa", () => {
  assert.equal(tituloCorto("Pintar la pieza. Detalle: con todo\nesto"), "Pintar la pieza");
  assert.match(enLineas(hallar([[nodo(1, "Diario", "Casa", { contenido: "x".repeat(24_300) }), 1]]), "diario")[1], /\[nota\] 24 mil letras #/);
});

test("el trozo: sin tildes, con su sección, y no confunde un título con un comentario de código", () => {
  const c = "Inicio.\n## Costos\nNada.\n```\n# no es sección\n```\n" + "Relleno previo largo. ".repeat(12) + "La revisión técnica cuesta poco.\n## Otra\nplanta";
  const t = trozoQueCalza(c, "revision tecnica")!;
  assert.equal(t.seccion, "Costos");
  assert.match(t.trozo, /^….*La revisión técnica cuesta poco\.$/);
  assert.deepEqual(trozoQueCalza("Primera.\nSegunda", "zzz"), { trozo: "Primera." });
  assert.equal(trozoQueCalza("", "x"), null);
  for (const x of ["ÁÉñ İ ﬁ 😀 ß"]) assert.equal(plano(x).length, x.length);
  assert.ok(trozoQueCalza("a (b) c++ [x", "c++ (b [x")); // los signos no rompen la expresión
});

test("con varios igual de buenos dice qué los separa mejor; con uno claro, nada", () => {
  const varios = [nodo(1, "Viaje a", "V", { tipo: "nota" }), nodo(2, "Viaje b", "V", { tipo: "tarea" }), nodo(3, "Viaje c", "V", { tipo: "tarea" }), nodo(4, "Viaje d", "V", { tipo: "nota" })];
  assert.equal(diferencias(varios), "Hay 4 igual de parecidos; se diferencian por tipo: nota (2), tarea (2).");
  assert.match(enLineas(hallar(varios.map((n) => [n, 1])), "viaje").at(-1)!, /^Hay 4 igual/);
  assert.ok(!enLineas(hallar([[varios[0], 2], [varios[1], 1], [varios[2], 1]]), "viaje").some((x) => x.startsWith("Hay")));
});

// Un cliente de Supabase de mentira: anota cada consulta y contesta lo que diga `responder`.
function clienteFalso(rpc: unknown, filas: (tabla: string, ids?: string[]) => unknown[]) {
  const pedidos: { tabla: string; ids?: string[] }[] = [];
  const db = {
    rpc: async () => rpc,
    from(tabla: string) {
      const p: { tabla: string; ids?: string[] } = { tabla };
      pedidos.push(p);
      const q: any = new Proxy({}, { get: (_t, k) => k === "then" ? (ok: any) => ok({ data: filas(tabla, p.ids), error: null })
        : (...a: any[]) => { if (k === "in") p.ids = a[1]; return q; } });
      return q;
    },
  };
  return { db: db as any, pedidos };
}

test("el orden es el de la base, no el de la tabla", async () => {
  const { db } = clienteFalso({ data: [{ id: "b", puntaje: 1, faltan: [], total: 9 }, { id: "a", puntaje: 0.5, faltan: ["x"], total: 9 }], error: null },
    (t) => t === "nodos" ? [{ id: "a", titulo: "A", tipos: { clave: "nota" } }, { id: "b", titulo: "B", tipos: { clave: "nota" } }] : []);
  const r = await crearRepositorio(db, "yo").buscarNodos({ texto: "x", limite: 20 });
  assert.deepEqual([r.nodos.map((n) => n.id), r.total, r.calces.get("a")], [["b", "a"], 9, { puntaje: 0.5, faltan: ["x"] }]);
});

test("sin el SQL 0061 sigue buscando, y en una carpeta grande los ids van de a 100", async () => {
  const muchos = Array.from({ length: 250 }, (_, i) => ({ id: id(i), titulo: `N${i}`, tipos: { clave: "nota" }, actualizado_en: `2026-01-01T00:00:00.${String(i).padStart(3, "0")}` }));
  const { db, pedidos } = clienteFalso({ data: null, error: { code: "PGRST202", message: "no está" } },
    (t, ids) => t === "arbol" ? (ids ? [] : muchos) : muchos.filter((m) => ids!.includes(m.id)));
  const r = await crearRepositorio(db, "yo").buscarNodos({ texto: "x", dentro: "carpeta", limite: 5 });
  assert.deepEqual(r.nodos.map((n) => n.titulo), ["N249", "N248", "N247", "N246", "N245"]);
  assert.ok(pedidos.every((p) => (p.ids?.length ?? 0) <= 100));
  await assert.rejects(crearRepositorio(clienteFalso({ data: null, error: { code: "57014", message: "tardó" } }, () => []).db, "yo").buscarNodos({ texto: "x", limite: 5 }), /tardó/);
});
