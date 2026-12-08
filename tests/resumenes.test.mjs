// Paso 250: las cuentas de número, anillo, gráfico y columnas de relación, y que lo elegido se guarde y se lea igual.
import test from "node:test";
import assert from "node:assert/strict";
import { anchoDe, medir, cifraDe, cifraLegible, graficoDe, porColumna, enElTiempo, relacionadas, relacionesDe,
  columnaDeRelacion, relacionNueva, resumenesDe, nombreDeRelacion } from "../docs/js/resumenes.js";
import { columnasDe, ordenarPor, agrupar } from "../docs/js/tabla.js";
import { limpiarSecciones, recetaDe } from "../docs/js/vista-carpeta.js";
import { validarReceta } from "../docs/js/receta.js";

const TIPOS = {
  tarea: { nombre: "Tarea", propiedades: [{ clave: "estado", nombre: "Estado", tipo: "estado" }, { clave: "horas", nombre: "Horas", tipo: "numero" }] },
  proyecto: { nombre: "Proyecto", propiedades: [] },
  planta: { nombre: "Planta", propiedades: [] },
};
const tipoDe = (c) => TIPOS[c];
const n = (id, clave, extra = {}) => ({ id, titulo: id, props: {}, tipos: { clave, nombre: TIPOS[clave].nombre }, ...extra });
const t1 = n("t1", "tarea", { estado: "Hecho", fecha: "2026-10-05", props: { horas: 2 } });
const t2 = n("t2", "tarea", { estado: "Por hacer", fecha: "2026-12-08", props: { horas: "5" } });
const t3 = n("t3", "tarea", { estado: "Hecho" });
const tareas = [t1, t2, t3];
const cols = columnasDe(tareas, tipoDe);
const HOY = "2026-12-08";

test("las cifras", () => {
  const m = (que, campo) => medir({ que, campo }, tareas, tipoDe, HOY);
  assert.equal(m("cuantos"), 3);
  assert.equal(Math.round(m("hecho")), 67);
  assert.deepEqual([m("total", "horas"), m("promedio", "horas"), m("min", "horas"), m("max", "horas")], [7, 3.5, 2, 5]);
  assert.equal(medir({ que: "hecho" }, [n("p", "planta")], tipoDe, HOY), null);
  assert.equal(medir({ que: "max", campo: "horas" }, [t3], tipoDe, HOY), null);
  assert.equal(cifraLegible("hecho", null), "—");
});

test("lo que muestra cada bloque sin elegir nada, y el ancho", () => {
  assert.deepEqual(cifraDe({ como: "numero" }, tareas, cols, tipoDe), { que: "cuantos" });
  assert.deepEqual(cifraDe({ como: "numero", calculo: { que: "total", campo: "horas" } }, tareas, cols, tipoDe), { que: "total", campo: "horas" });
  assert.equal(cifraDe({ como: "anillo", cifra: { que: "total", campo: "horas" } }, tareas, cols, tipoDe).que, "hecho");
  assert.equal(cifraDe({ como: "anillo" }, [n("p", "planta")], columnasDe([n("p", "planta")], tipoDe), tipoDe), null);
  assert.deepEqual([anchoDe({ como: "numero" }), anchoDe({ como: "grafico" }), anchoDe({ como: "lista" }), anchoDe({ como: "lista", ancho: 2 })], [1, 2, 4, 2]);
});

test("el gráfico por columna: en su orden, y el color sigue al grupo aunque se filtre", () => {
  const g = graficoDe({}, cols);
  assert.deepEqual([g.tipo, g.por, g.que], ["barras", "estado", "cuantos"]);
  assert.deepEqual(porColumna(tareas, tareas, g).map((f) => [f.nombre, f.valor, f.lugar]), [["Por hacer", 1, 0], ["Hecho", 2, 1]]);
  assert.deepEqual(porColumna([t1, t3], tareas, g).map((f) => f.lugar), [1]);
  const suma = graficoDe({ grafico: { que: "total", campo: "horas" } }, cols);
  assert.deepEqual(porColumna(tareas, tareas, suma).map((f) => f.valor), [5, 2]);
  // Sin Estado ni opciones: por categoría.
  assert.equal(graficoDe({}, columnasDe([n("p", "planta")], tipoDe)).por, "_categoria");
});

test("el gráfico en el tiempo: meses seguidos, lo sin fecha aparte y a lo más 12", () => {
  const r = enElTiempo(tareas, graficoDe({ grafico: { tipo: "tiempo" } }, cols));
  assert.deepEqual(r.barras.map((b) => [b.nombre, b.valor]), [["oct 26", 1], ["nov 26", 0], ["dic 26", 1]]);
  assert.equal(r.sinFecha, 1);
  const vieja = enElTiempo([n("v", "tarea", { fecha: "2020-01-01" }), t2], { por: "mes", que: "cuantos" });
  assert.deepEqual([vieja.barras.length, vieja.antes], [12, 1]);
  assert.deepEqual(enElTiempo([t2], { por: "semana", que: "cuantos" }).barras, [{ nombre: "7 dic", valor: 1 }]);
});

const p1 = n("p1", "proyecto"), p2 = n("p2", "proyecto");
const todos = new Map([p1, p2, ...tareas].map((x) => [x.id, x]));
const fuente = { dentro: (id) => (id === "p1" ? tareas : []), nodo: (id) => todos.get(id),
  conexiones: [{ origen_id: "p2", relacion: "bloqueado_por", destino_id: "p1" }, { origen_id: "p2", relacion: "relacionado_con", destino_id: "t1" }] };

test("lo relacionado: lo de adentro y las conexiones, hacia su lado", () => {
  assert.deepEqual(relacionesDe([p1, p2], fuente), [{ de: "adentro", categoria: "tarea" }, { de: "bloqueado_por" }, { de: "entra:bloqueado_por" }, { de: "relacionado_con" }]);
  const ids = (x, de) => relacionadas(x, { de }, fuente).map((y) => y.id);
  assert.deepEqual([ids(p2, "bloqueado_por"), ids(p1, "bloqueado_por"), ids(p1, "entra:bloqueado_por")], [["p1"], [], ["p2"]]);
  assert.deepEqual([ids(p2, "relacionado_con"), ids(t1, "relacionado_con")], [["t1"], ["p2"]]);
  assert.equal(nombreDeRelacion({ de: "entra:bloqueado_por" }), "Bloquea a");
});

test("la columna de relación: resume, ordena y agrupa", () => {
  const nueva = relacionNueva({ de: "adentro", categoria: "tarea" }, [{ id: 3 }], tipoDe);
  assert.deepEqual(nueva, { id: 4, de: "adentro", categoria: "tarea", que: "hecho" });
  const col = columnaDeRelacion(nueva, [p1, p2], fuente, tipoDe, HOY);
  assert.deepEqual([col.clave, col.nombre, col.tipo], ["_rel4", "Adentro: Tarea · % hecho", "numero"]);
  assert.deepEqual([Math.round(col.valor(p1)), col.valor(p2)], [67, null]);
  assert.deepEqual(ordenarPor([p2, p1], col).map((x) => x.id), ["p1", "p2"]);
  assert.ok(resumenesDe(col, [p1, p2], tipoDe).some((r) => r.que === "max" && r.campo === "horas"));
  const cuantas = columnaDeRelacion({ ...nueva, que: "cuantos" }, [p1, p2], fuente, tipoDe, HOY);
  assert.deepEqual([cuantas.valor(p1), cuantas.valor(p2)], [3, 0]);
  const nombres = columnaDeRelacion({ id: 1, de: "bloqueado_por", que: "nombres" }, [p1, p2], fuente, tipoDe, HOY);
  assert.deepEqual(agrupar([p1, p2], nombres).map(([g]) => g), ["p1", "Sin bloqueada por"]);
});

test("lo elegido se guarda y se lee igual; lo que no se entiende se salta", () => {
  const s = [{ muestra: "tipo:tarea", como: "numero", ancho: 2, cifra: { que: "max", campo: "horas" } },
    { muestra: "todo", como: "grafico", grafico: { tipo: "dona", por: "estado", que: "cuantos" } },
    { muestra: "carpetas", como: "tabla", tabla: { orden: { col: "_rel1", al: -1 }, rel: [{ id: 1, de: "adentro", categoria: "tarea", que: "hecho" }] } }];
  assert.deepEqual(limpiarSecciones(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(limpiarSecciones([{ muestra: "todo", como: "anillo", ancho: 9, cifra: { que: "borrar" }, grafico: { tipo: "torta" }, tabla: { rel: [{ de: "x" }] } }]),
    [{ muestra: "todo", como: "anillo" }]);
  for (const x of s) assert.ok(validarReceta(recetaDe(x)).ok);
});

test("un número con coma cuenta, y un bloque nuevo con una muestra que ya no está se conserva", () => {
  assert.equal(medir({ que: "total", campo: "horas" }, [n("a", "tarea", { props: { horas: "2,5" } }), t1], tipoDe, HOY), 4.5);
  assert.deepEqual(limpiarSecciones([{ muestra: "otra", como: "numero" }]), [{ muestra: "otra", como: "numero" }]);
});
