// Paso 261: las propiedades de resumen (docs/js/resumen.js): qué definen, qué calculan para cada cosa y cómo lo dicen.
import test from "node:test";
import assert from "node:assert/strict";
import { limpiarResumen, limpiarResumenes, resumenesDe, DE_FABRICA, valorDe, valoresDe, resumenDeColumna, conResumen, claveNueva, legible, TOPES_RESUMEN } from "../docs/js/resumen.js";
import { HOY, fuente, fuenteGrande, NODO, en } from "./resumen-casos.mjs";

const ctx = (f = fuente()) => ({ fuente: f, hoy: HOY });
const ramo = resumenesDe("ramo");
const [NOTA, ASISTENCIA, PROXIMA] = ramo;
const hecho = { clave: "avance", nombre: "Avance", de: "adentro", categoria: "tarea", que: "hecho" };

test("las definiciones de fábrica del ramo se entienden", () => {
  assert.deepEqual(ramo.map((d) => d.clave), ["nota", "asistencia", "proxima"]);
  assert.deepEqual(resumenesDe("proyecto"), []); // otra categoría: ninguna de fábrica
  assert.equal(Object.keys(DE_FABRICA).length, 1);
});

test("una definición mala se descarta sin romper a las demás", () => {
  const malas = [null, 5, [], {}, { ...hecho, clave: "Con Espacio" }, { ...hecho, nombre: "" }, { ...hecho, que: "inventada" }, { ...hecho, de: "a b" },
    { ...hecho, de: "registros:x", que: "hecho" }, { ...hecho, que: "total" }, { ...hecho, que: "promedio_ponderado", campo: "nota" },
    { ...hecho, filtro: [{ campo: "x", op: "raro" }] }, { ...hecho, filtro: [{ campo: "x", op: "vacio", valor: 1 }] }, { ...hecho, categoria: "A B" },
    { ...NOTA, escala: [7, 1] }, { ...NOTA, meta: "4" }, { ...ASISTENCIA, minimo: { valor: "75" } }, { ...hecho, filtro: Array(7).fill({ campo: "x", op: "vacio" }) }];
  for (const m of malas) assert.equal(limpiarResumen(m), null, JSON.stringify(m));
  const lista = limpiarResumenes([hecho, null, { ...hecho, nombre: "Repetida" }, ...Array.from({ length: 20 }, (_, i) => ({ ...hecho, clave: "k" + i }))]);
  assert.equal(lista.length, TOPES_RESUMEN.resumenes);
  assert.equal(lista[0].nombre, "Avance"); // la primera clave gana
  assert.deepEqual(limpiarResumenes("no"), []);
  // Solo guarda lo que conoce.
  assert.deepEqual(limpiarResumen({ ...hecho, truco: "x", __proto__: { z: 1 } }), hecho);
});

test("sin fila en la cuenta, los de fábrica; con una fila, solo esa; vacía, ninguna", () => {
  assert.equal(resumenesDe("ramo", undefined), DE_FABRICA.ramo);
  const fila = [hecho];
  assert.deepEqual(resumenesDe("ramo", fila).map((d) => d.clave), ["avance"]);
  assert.equal(resumenesDe("ramo", fila), resumenesDe("ramo", fila)); // el mismo arreglo da las mismas definiciones (el caché las reconoce)
  assert.deepEqual(resumenesDe("ramo", []), []);
  assert.deepEqual(resumenesDe("ramo", [null, 5]), []);
});

test("nota: promedio ponderado, sin contar la guía (peso 0), las clases ni lo que falta; dice lo que necesitas", () => {
  const r = valorDe(NOTA, NODO.r1, ctx());
  assert.equal(r.valor, 5.5); // (6·30 + 5·30) / 60; la guía vale 0, el control es formativo y falta el certamen 3
  assert.equal(r.texto, "5,5");
  assert.equal(r.sub, "Necesitas 1,8 en lo que falta"); // (4·100 − 330) / 40 = 1,75
  assert.equal(r.tono, null);
});

test("nota: sin ponderación avisa, un 70 no entra y sin notas no hay nota", () => {
  const f = valorDe(NOTA, NODO.r2, ctx());
  assert.equal(f.sub, "Falta la ponderación de 1"); // Prueba 1 no tiene peso: promedio simple de las notas buenas (6 y 4; el 70 no entra)
  assert.equal(f.valor, 5);
  const vacio = valorDe(NOTA, NODO.r3, ctx());
  assert.deepEqual(vacio, { valor: null, texto: "—", sub: "Sin notas todavía", tono: null, cual: null });
});

test("nota: bajo la meta es alerta, y si ni con 7 se llega, también", () => {
  const f = fuente();
  en(f, "c1").props.nota = 2; // 2 y 5: 3,5 < 4
  const bajo = valorDe(NOTA, en(f, "r1"), ctx(f));
  assert.equal(bajo.tono, "alerta");
  const g = fuente();
  en(g, "c1").props.nota = 1;
  en(g, "c2").props.nota = 1;
  const nada = valorDe(NOTA, en(g, "r1"), ctx(g)); // (400 − 60) / 40 = 8,5 > 7
  assert.equal(nada.sub, "Ni con 7,0 llegas a 4,0");
  assert.equal(nada.tono, "alerta");
});

test("sin meta y con cosas por evaluar no dice «Todo evaluado»; el tono mira lo que se ve", () => {
  const sinMeta = { ...NOTA, meta: undefined };
  delete sinMeta.meta;
  const r = valorDe(sinMeta, NODO.r1, ctx());
  assert.equal(r.sub, null);
  const f = fuente();
  for (const id of ["c3"]) en(f, id).props = { nota: 5, peso: 40 };
  assert.equal(valorDe(sinMeta, en(f, "r1"), ctx(f)).sub, "Todo evaluado");
  assert.equal(valorDe(PROXIMA, NODO.r1, ctx()).cual.dia, "2026-12-09");
});

test("asistencia: el porcentaje de sus registros, contra el mínimo del ramo (o 75 si no lo tiene)", () => {
  const a = valorDe(ASISTENCIA, NODO.r1, ctx()); // 1, 0, "1", 1: el «1» escrito como texto cuenta; el hábito no es asistencia
  assert.equal(a.valor, 75);
  assert.equal(a.texto, "75 %");
  assert.equal(a.sub, "Mínimo 80 %"); // asistencia_minima del ramo
  assert.equal(a.tono, "alerta");
  const b = valorDe(ASISTENCIA, NODO.r2, ctx()); // 8 de 10; sin propiedad: 75
  assert.deepEqual([b.valor, b.sub, b.tono], [80, "Mínimo 75 %", null]);
  assert.deepEqual(valorDe(ASISTENCIA, NODO.r3, ctx()), { valor: null, texto: "—", sub: null, tono: null, cual: null }); // sin registros
  // Cambiar la propiedad del ramo cambia el umbral (no se guarda el resultado).
  const f = fuente();
  en(f, "r1").props = { asistencia_minima: 70 };
  assert.equal(valorDe(ASISTENCIA, en(f, "r1"), ctx(f)).tono, null);
});

test("próxima evaluación: la más cercana sin nota, con su nombre; las que se repiten y las pasadas no cuentan", () => {
  // El control de mañana es formativo (peso 0) pero sigue siendo lo próximo que viene, como en la Universidad de antes.
  const r = valorDe(PROXIMA, NODO.r1, ctx());
  assert.equal(r.texto, "Control · mañana");
  assert.deepEqual(r.cual, { id: "c4", titulo: "Control", dia: "2026-12-09" });
  const f = fuente();
  en(f, "c4").props.nota = 5; // ya tiene nota: no es lo que viene
  const siguiente = valorDe(PROXIMA, en(f, "r1"), ctx(f));
  assert.equal(siguiente.texto, "Certamen 3 · en 7 días");
  assert.equal(siguiente.valor, 7);
  assert.deepEqual(siguiente.cual, { id: "c3", titulo: "Certamen 3", dia: "2026-12-15" }); // 13:00 UTC = 10:00 en Chile: el mismo día
  assert.equal(valorDe(PROXIMA, NODO.r3, ctx()).sub, "Nada pendiente con fecha");
  assert.equal(valorDe(PROXIMA, NODO.r2, ctx()).texto, "—");
});

test("sirve para cualquier categoría: lo hecho de un proyecto, a cualquier profundidad", () => {
  const r = valorDe(hecho, NODO.p1, ctx());
  assert.equal(r.valor, 75); // pintar, podar y «de otra persona» hechas; comprar por hacer: 3 de 4
  assert.equal(r.texto, "75 %");
  assert.equal(valorDe(hecho, NODO.p2, ctx()).texto, "—"); // sin nada adentro
  const sumas = { clave: "horas", nombre: "Horas", de: "adentro", categoria: "tarea", que: "total", campo: "horas" };
  assert.equal(valorDe(sumas, NODO.p1, ctx()).texto, "6,5"); // 3 + 1,5 + «2»
  for (const [que, esperado] of [["min", 1.5], ["max", 3], ["promedio", 6.5 / 3]]) assert.equal(valorDe({ ...sumas, clave: que, que }, NODO.p1, ctx()).valor, esperado, que);
  assert.equal(valorDe({ ...sumas, que: "cuantos", clave: "c", campo: undefined, nombre: "Cuántas" }, NODO.p1, ctx()).valor, 4);
  const faltan = { clave: "falta", nombre: "Falta", de: "adentro", categoria: "tarea", que: "dias_que_faltan", campo: "Fecha" };
  assert.equal(valorDe(faltan, NODO.p1, ctx()).texto, "en 4 días");
  assert.equal(legible("dias_que_faltan", 0), "hoy");
  assert.equal(legible("dias_que_faltan", 1), "mañana");
});

test("también lo conectado: lo que depende de ella y lo que le llega", () => {
  const sale = { clave: "depende", nombre: "Depende de", de: "depende_de", que: "cuantos" };
  const entra = { clave: "dependen", nombre: "Dependen", de: "entra:depende_de", que: "cuantos" };
  assert.equal(valorDe(sale, NODO.t1, ctx()).valor, 2);
  assert.equal(valorDe(entra, NODO.t2, ctx()).valor, 2);
  assert.equal(valorDe(entra, NODO.t1, ctx()).valor, 0);
  const sinLado = { clave: "rel", nombre: "Relacionadas", de: "relacionado_con", que: "cuantos" };
  assert.equal(valorDe(sinLado, NODO.t3, ctx()).valor, 1); // se lee igual hacia los dos lados
  assert.equal(valorDe(sinLado, NODO.t2, ctx()).valor, 1);
});

test("una fórmula que falla no rompe: el mensaje queda en sub", () => {
  const mala = { clave: "m", nombre: "Mala", de: "adentro", que: "total", campo: "no existe" };
  const r = valorDe(mala, NODO.p1, ctx());
  assert.equal(r.valor, 0);
  assert.equal(valoresDe([hecho, mala], NODO.p1, ctx()).length, 2);
});

test("el caché: lo mismo no se calcula dos veces, y un cambio de datos o de día lo renueva", () => {
  const f = fuente();
  const a = valorDe(NOTA, NODO.r1, ctx(f));
  assert.equal(valorDe(NOTA, NODO.r1, ctx(f)), a); // el mismo objeto
  const g = { ...f, nodos: [...f.nodos] }; // base.js copia el arreglo en cada cambio
  en(g, "c3").props = { nota: 7, peso: 40 };
  assert.equal(valorDe(NOTA, en(g, "r1"), ctx(g)).valor, (6 * 30 + 5 * 30 + 7 * 40) / 100);
  assert.notEqual(valorDe(PROXIMA, NODO.r1, { fuente: f, hoy: "2026-12-10" }).valor, valorDe(PROXIMA, NODO.r1, ctx(f)).valor);
});

test("Guardar como propiedad: una columna de relación se vuelve una definición", () => {
  const d = resumenDeColumna({ id: 1, de: "adentro", categoria: "tarea", que: "hecho" }, "Adentro: Tarea · % hecho", []);
  assert.deepEqual(d, { clave: "adentro_tarea_hecho", nombre: "Adentro: Tarea · % hecho", de: "adentro", categoria: "tarea", que: "hecho" });
  assert.equal(valorDe(d, NODO.p1, ctx()).valor, 75);
  assert.equal(resumenDeColumna({ id: 1, de: "adentro", que: "nombres" }, "Adentro", []), null); // solo nombres: nada que calcular
  assert.equal(resumenDeColumna({ id: 1, de: "adentro", que: "total" }, "Total sin campo", []), null);
  assert.equal(claveNueva("Próxima evaluación", [{ clave: "proxima_evaluacion" }]), "proxima_evaluacion_2");
  assert.equal(claveNueva("¡¡!!", []), "resumen");
  const c = conResumen([], d);
  assert.deepEqual([c.ok, c.lista, c.repetida], [true, [d], false]);
  assert.equal(conResumen(c.lista, { ...d, clave: "otra", nombre: "Otra" }).repetida, true); // la misma cuenta no se guarda dos veces
  assert.equal(conResumen(Array.from({ length: 12 }, (_, i) => ({ ...d, clave: "k" + i, que: "cuantos", campo: String(i) })), d).ok, false);
});

test("un ramo con cientos de evaluaciones no se pone lento", () => {
  const f = fuenteGrande(600, 30);
  const ramos = f.nodos.filter((n) => n.tipos.clave === "ramo");
  const antes = performance.now();
  for (const r of ramos) valoresDe(ramo, r, ctx(f)); // la ficha, las tarjetas y la tabla piden lo mismo
  const primera = performance.now() - antes;
  const segunda0 = performance.now();
  for (let i = 0; i < 20; i++) for (const r of ramos) valoresDe(ramo, r, ctx(f));
  assert.ok(primera < 1500, `la primera vez tardó ${primera.toFixed(0)} ms`);
  assert.ok(performance.now() - segunda0 < 50, "repetirlo (del caché) tiene que ser casi gratis");
});
