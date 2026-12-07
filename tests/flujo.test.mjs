// Paso 220: Servidor → Flujo. Lo que mide el servidor (medir.py --json) convertido en alertas, metas y tendencia,
// y el recolector que no se cae si el script no está o devuelve otra cosa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alertasDe, metasDe, semanas, resumenDe, sesionesCaras, lunesDe, etiquetaSemana, millones, masPesada, rangoSemana, diaConNombre,
  porSemana, resumenSemana, porDia, cuando, sesionesRecientes, recomendacionesDe } from "../docs/js/flujo-datos.js";
import { leerFlujo, diaLocal, medirFlujo } from "../estado-servidor/flujo.mjs";

// Datos de ejemplo con la forma de medir.py 7 --json (números inventados).
const ejemplo = (cambios = {}) => ({
  dias: 7, medido: 1_796_589_549, metas: { claude_md_kb: 10, ctx_inicial_k: 60, ctx_max_k: 200, turnos_max: 200, salida_herramienta_k: 15 },
  alertas: [
    { clave: "herramienta:buscar_nodos", texto: "buscar_nodos devuelve 16.8 k caracteres por llamada" },
    { clave: "ctx_inicial", texto: "Cada sesión parte con 76 k tokens: revisar skills, conectores y CLAUDE.md" },
    { clave: "sesiones_largas", texto: "18 sesiones largas se llevaron el 83 % de los tokens: una tarea por sesión" },
  ],
  sesiones: 52, turnos: 6460, tokens_leidos: 1_179_197_392, tokens_escritos: 6_417_667, ctx_inicial_k: 76, sesiones_largas: 18,
  pct_leido_largas: 83, sesiones_muchos_turnos: 13, modelos: { "claude-opus-5-5": 6400, "claude-haiku-5-5": 49 }, subagentes: 4,
  skills: { "claude-api": 3 }, imagenes: 142,
  herramientas: [{ nombre: "Bash", caracteres: 4_060_091, llamadas: 2244 }, { nombre: "buscar_nodos", caracteres: 1_291_803, llamadas: 77 }],
  claude_md_kb: 8.7, memorias: 2, skills_instaladas: 14, ramas_unidas: 10, ...cambios,
});
const ahora = 1_796_589_549_000 + 20 * 60_000; // 20 minutos después de medir

test("las alertas salen en simple, con qué hacer y la más cara primero", () => {
  const as = alertasDe({ datos: ejemplo() }, ahora);
  assert.deepEqual(as.map((a) => a.clave), ["sesiones_largas", "ctx_inicial", "herramienta:buscar_nodos"]);
  assert.equal(as[0].titulo, "18 sesiones largas se llevaron el 83 % de los tokens");
  assert.match(as[0].hacer, /Una tarea por sesión/);
  assert.equal(as[0].tono, "alerta"); // más de la mitad de los tokens: en rojo
  assert.equal(as[1].tono, "aviso");
  assert.equal(as[2].titulo, "buscar_nodos devuelve 16,8 k caracteres por llamada (meta 15 k)");
});

test("una alerta desconocida sale con el texto de medir.py, partido en qué pasa y qué hacer", () => {
  const [a] = alertasDe({ datos: ejemplo({ alertas: [{ clave: "nueva", texto: "Algo pasó: haz esto" }] }) }, ahora);
  assert.deepEqual([a.titulo, a.hacer, a.tono], ["Algo pasó", "haz esto", "aviso"]);
});

test("sin alertas no hay nada que mostrar; una medición vieja avisa primero", () => {
  assert.deepEqual(alertasDe({ datos: ejemplo({ alertas: [] }) }, ahora), []);
  assert.deepEqual(alertasDe(null, ahora), []);
  const viejas = alertasDe({ datos: ejemplo({ alertas: [] }) }, ahora + 5 * 3_600_000);
  assert.equal(viejas[0].clave, "atrasada");
  assert.match(viejas[0].titulo, /hace 5 h/);
});

test("los números contra su meta", () => {
  const ms = Object.fromEntries(metasDe(ejemplo()).map((m) => [m.clave, m]));
  assert.deepEqual(Object.keys(ms), ["ctx_inicial", "sesiones_largas", "subagentes", "claude_md", "herramienta"]);
  assert.equal(ms.ctx_inicial.valor, "76 k");
  assert.equal(ms.ctx_inicial.ok, false);
  assert.equal(ms.sesiones_largas.valor, "83 %");
  assert.equal(ms.sesiones_largas.ok, false); // 18 de 52 es más de un cuarto
  assert.equal(ms.subagentes.ok, null); // sin meta
  assert.equal(ms.claude_md.ok, true);
  assert.equal(ms.herramienta.nombre, "La herramienta más pesada: buscar_nodos"); // la que más devuelve POR LLAMADA, no en total
  assert.equal(metasDe(ejemplo({ sesiones_largas: 10 })).find((m) => m.clave === "sesiones_largas").ok, true);
  assert.deepEqual(metasDe(null), []);
  assert.equal(masPesada({}), null);
});

test("la tendencia toma la última medición de cada semana, de la más vieja a la más nueva", () => {
  assert.equal(lunesDe("2026-12-06"), "2026-11-30"); // domingo → su lunes
  assert.equal(lunesDe("2026-11-30"), "2026-11-30");
  assert.equal(etiquetaSemana("2026-11-30"), "30 nov");
  const filas = [
    { dia: "2026-12-06", datos: ejemplo() },
    { dia: "2026-11-24", datos: ejemplo({ tokens_leidos: 9e8, sesiones_largas: 5, ctx_inicial_k: 50 }) },
    { dia: "2026-11-30", datos: ejemplo({ tokens_leidos: 1e9 }) },
    { dia: "2026-11-25", datos: ejemplo({ tokens_leidos: 8e8, sesiones_largas: 5, ctx_inicial_k: 55 }) },
  ];
  const ss = semanas(filas);
  assert.deepEqual(ss.map((s) => s.lunes), ["2026-11-23", "2026-11-30"]);
  assert.equal(ss[0].dia, "2026-11-25");
  assert.equal(ss[0].tokens, 8e8);
  assert.deepEqual([ss[0].largas_de_mas, ss[0].ctx_alto], [false, false]);
  assert.equal(ss[1].dia, "2026-12-06");
  assert.deepEqual([ss[1].largas_de_mas, ss[1].ctx_alto], [true, true]);
  assert.equal(semanas(filas, 1).length, 1);
  assert.deepEqual(semanas(null), []);
});

test("la semana en números", () => {
  const r = Object.fromEntries(resumenDe(ejemplo()).map(([k, v]) => [k, v]));
  assert.equal(r["Tokens leídos"], "1.179 M");
  assert.equal(r["Tokens escritos"], "6,4 M");
  assert.equal(r["Modelos"], "opus-5-5 6.400 · haiku-5-5 49");
  assert.equal(r["Sesiones con más de 200 turnos"], "13");
  assert.equal(millones(null), "—");
});

test("el recolector solo guarda un objeto con su fecha de medición", () => {
  assert.equal(leerFlujo(JSON.stringify(ejemplo())).sesiones, 52);
  assert.deepEqual(leerFlujo('{"medido": 1}').alertas, []);
  assert.throws(() => leerFlujo("Traceback (most recent call last)"), /JSON/);
  assert.throws(() => leerFlujo("[1, 2]"), /objeto/);
  assert.throws(() => leerFlujo('{"sesiones": 1}'), /medido/);
  assert.equal(diaLocal(new Date(2026, 11, 6, 23, 59)), "2026-12-06");
  assert.equal(diaLocal(new Date(2026, 0, 2)), "2026-01-02");
});

test("si el script no existe, el recolector da un error (y el panel sigue)", async () => {
  await assert.rejects(medirFlujo("/no/existe/medir.py"), /no existe/);
});

// Paso 223: las sesiones más caras y la sesión típica.
const caras = { tokens_mediana: 10_000_000, turnos_mediana: 86, sesiones_caras: [
  { pedido: "quiero seguir haciendo la pagina web", dia: "2026-12-06", turnos: 514, tokens: 109_000_000, pico_k: 367 },
  { pedido: null, dia: "2026-12-05", turnos: 120, tokens: 54_500_000, pico_k: 210 },
  { pedido: "sin tokens", turnos: 3 },
] };

test("las sesiones más caras: pedido, detalle, ancho de la barra y cuántas típicas valen", () => {
  const ss = sesionesCaras(ejemplo(caras));
  assert.equal(ss.length, 2); // la que no trae tokens se salta
  assert.equal(ss[0].pedido, "quiero seguir haciendo la pagina web");
  assert.equal(ss[0].tokens, "109 M");
  assert.equal(ss[0].detalle, "514 turnos · llegó a 367 k · 9 % de la semana");
  assert.equal(ss[0].veces, 11);
  assert.equal(ss[0].ancho, 100);
  assert.equal(ss[1].ancho, 50);
  assert.equal(ss[1].pedido, "(sin mensaje inicial)");
});

test("una medición de antes del paso 223 no trae sesiones caras ni sesión típica", () => {
  assert.deepEqual(sesionesCaras(ejemplo()), []);
  assert.deepEqual(sesionesCaras(null), []);
  assert.equal(resumenDe(ejemplo()).some(([k]) => k === "Sesión típica"), false);
  assert.deepEqual(resumenDe(ejemplo(caras)).find(([k]) => k === "Sesión típica").slice(0, 2), ["Sesión típica", "10,0 M · 86 turnos"]);
});

// ── Paso 235: por día, por semana, últimas sesiones y recomendaciones ──
const nuevo = (cambios = {}) => ejemplo({
  por_semana: [
    { lunes: "2026-11-23", tokens: 900_000_000, sesiones: 40, turnos: 4000, dias_activos: 6 },
    { lunes: "2026-11-30", tokens: 1_306_000_000, sesiones: 66, turnos: 7000, dias_activos: 5 },
    { lunes: "2026-12-07", tokens: 129_000_000, sesiones: 8, turnos: 600, dias_activos: 1 },
  ],
  por_dia: [
    { dia: "2026-12-02", tokens: 100_000_000, sesiones: 5, turnos: 500 },
    { dia: "2026-12-03", tokens: 150_000_000, sesiones: 8, turnos: 800 },
    { dia: "2026-12-04", tokens: 200_000_000, sesiones: 10, turnos: 900 },
    { dia: "2026-12-05", tokens: 254_000_000, sesiones: 12, turnos: 1000 },
    { dia: "2026-12-06", tokens: 602_000_000, sesiones: 31, turnos: 3800 },
    { dia: "2026-12-07", tokens: 129_000_000, sesiones: 8, turnos: 600 },
  ],
  sesiones_recientes: [
    { pedido: "panel de flujo", inicio: "2026-12-07T10:00:00", fin: "2026-12-07T11:30:00", turnos: 300, tokens: 90_000_000, pico_k: 240, inicial_k: 40 },
    { pedido: "", inicio: "2026-12-06T22:00:00", fin: "2026-12-06T22:20:00", turnos: 20, tokens: 3_000_000, pico_k: 80, inicial_k: 40 },
  ],
  tokens_sobre_tope: 468_770_557, tokens_mediana: 6_000_000, ...cambios,
});
const hoy = "2026-12-07"; // lunes

test("la semana va de lunes a domingo y se escribe «30 nov – 6 dic»", () => {
  assert.equal(rangoSemana("2026-11-30"), "30 nov – 6 dic");
  assert.equal(rangoSemana("2026-12-28"), "28 dic – 3 ene");
  assert.equal(diaConNombre("2026-12-06"), "dom 6 dic");
});

test("por semana: la en curso queda marcada y no se compara; la completa sí, contra la anterior", () => {
  const ss = porSemana(nuevo(), hoy);
  assert.deepEqual(ss.map((s) => [s.rango, s.en_curso, s.cambio_pct]),
    [["23 nov – 29 nov", false, null], ["30 nov – 6 dic", false, 45], ["7 dic – 13 dic", true, null]]);
  const r = resumenSemana(nuevo(), hoy);
  assert.equal(r.semana.rango, "30 nov – 6 dic");
  assert.equal(r.en_curso.rango, "7 dic – 13 dic");
  assert.equal(r.por_dia, 1_306_000_000 / 5);
  assert.equal(resumenSemana(ejemplo(), hoy), null); // medición vieja: sin por_semana
});

test("por día: 3 semanas de lunes a domingo, con 0 los días sin uso y los que faltan como futuro", () => {
  const { dias, tope, promedio } = porDia(nuevo(), hoy, 3);
  assert.equal(dias.length, 21);
  assert.equal(dias[0].dia, "2026-11-23");
  assert.ok(dias.every((x, i) => x.lunes === (i % 7 === 0)));
  assert.equal(dias.find((x) => x.dia === "2026-12-01").tokens, 0);
  assert.equal(dias.filter((x) => x.futuro).length, 6);
  assert.equal(dias.find((x) => x.hoy).dia, hoy);
  assert.equal(tope, 602_000_000);
  assert.equal(promedio, (100 + 150 + 200 + 254 + 602 + 129) * 1e6 / 6);
});

test("las últimas sesiones dicen cuándo, cuánto y si pasaron el tope", () => {
  const ahoraLocal = new Date("2026-12-07T20:00:00").getTime();
  assert.equal(cuando("2026-12-07T11:30:00", ahoraLocal), "hoy 11:30");
  assert.equal(cuando("2026-12-06T22:20:00", ahoraLocal), "ayer 22:20");
  assert.equal(cuando("2026-12-03T09:05:00", ahoraLocal), "jue 3 dic 09:05");
  const [a, b] = sesionesRecientes(nuevo(), ahoraLocal);
  assert.deepEqual([a.pedido, a.tokens, a.larga, a.veces, a.ancho], ["panel de flujo", "90,0 M", true, 15, 100]);
  assert.equal(a.detalle, "300 turnos · 1,5 h · llegó a 240 k");
  assert.equal(b.pedido, "(sin mensaje inicial)");
  assert.equal(b.larga, false);
  assert.deepEqual(sesionesRecientes(ejemplo()), []);
});

test("las recomendaciones: primero las alertas (con cuánto ahorra cortar a tiempo), después lo que se ve en los datos", () => {
  const rs = recomendacionesDe({ datos: nuevo() }, hoy, ahora);
  assert.deepEqual(rs.map((r) => r.clave),
    ["sesiones_largas", "ctx_inicial", "herramienta:buscar_nodos", "semana_sube", "turnos", "dia_pico", "subagentes", "imagenes", "ramas"]);
  assert.equal(rs[0].ahorro, "−469 M por semana");
  assert.ok(rs.slice(1).every((r) => r.ahorro === null));
  assert.equal(rs.find((r) => r.clave === "semana_sube").titulo, "La semana del 30 nov – 6 dic leyó 45 % más que la anterior");
  assert.match(rs.find((r) => r.clave === "dia_pico").titulo, /^El dom 6 dic leyó 602 M/);
  // Una semana tranquila y sin alertas: nada que recomendar.
  const tranquila = nuevo({ alertas: [], sesiones_muchos_turnos: 0, sesiones_largas: 0, imagenes: 3, ramas_unidas: 0,
    por_semana: [], por_dia: [{ dia: "2026-12-07", tokens: 1e6, sesiones: 1, turnos: 10 }] });
  assert.deepEqual(recomendacionesDe({ datos: tranquila }, hoy, ahora), []);
});
