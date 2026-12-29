// El apartado Servidor (paso 137): cómo está el servidor de la casa, en vivo.
//
// La web no le habla al servidor (él no se abre a internet): el servidor cuenta cómo está cada 5 segundos en la
// tabla servidor_estado (estado-servidor/enviar.mjs) y aquí se recibe al instante por tiempo real. Una vez por
// minuto deja también una muestra en servidor_muestras, con la que se dibujan los gráficos de la última hora y del día.
//
// Este archivo tiene su propia conexión (no usa la recarga de base.js): llega un dato cada 5 segundos y redibujar
// toda la web con cada uno sería un desperdicio. Cada ventana se anota con escuchar() y se redibuja sola.
//
//   conectarServidor()      trae lo último y se queda escuchando (una vez; la llaman las ventanas y la insignia)
//   pendienteDelServidor()  la insignia de la barra: si no responde, si un servicio se cayó, si el disco se llena...
//   las ventanas            cabecera, medidores, historia, servicios, sistema, procesos, red y tareas programadas
//                           (se anotan en widgets.js)
//   archivosServidor        paso 137b: un explorador de las carpetas del servidor. Pide cada carpeta o archivo con
//                           una fila en servidor_pedidos y el servidor la contesta (estado-servidor/archivos.mjs).
import { db, el } from "./base.js";
import { anotarSenal, mirarSenal, olvidarSenal } from "./senal.js";
import { cargando, trasLaCarga } from "./carga.js";
import { icono } from "./dibujos.js";

const EQUIPO = "servidor";
const S = { estado: null, muestras: [], vivo: [], error: "", conectado: false, enLinea: null, recibido: 0 };
const oyentes = new Set();
let canal = null;

// ---------- los datos ----------
export async function conectarServidor() {
  if (S.conectado) return;
  S.conectado = true;
  mirarSenal();
  abrirCanal();
  await traer();
}
// El aviso en tiempo real. Si se cae (pestaña dormida, wifi que se corta) supabase-js no siempre se recupera solo:
// por eso, si da error o se cierra, se rehace a los pocos segundos; y el vigilante de más abajo lo rehace si lo ve mudo.
let rehaciendo = null, vez = 0;
function abrirCanal() {
  const viejo = canal;
  canal = null; // antes de cerrarlo: su «CLOSED» no debe pedir otro canal
  if (viejo) db.removeChannel(viejo);
  const este = db.channel(`servidor-${++vez}`) // nombre nuevo cada vez: supabase-js reutiliza un canal con el mismo nombre
    .on("postgres_changes", { event: "*", schema: "public", table: "servidor_estado" }, ({ new: fila }) => { if (fila?.equipo !== EQUIPO) return; anotarSenal(fila, true); recibir(fila); })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "servidor_muestras" }, ({ new: m }) => {
      if (m?.equipo !== EQUIPO) return;
      S.muestras.push(m);
      avisar("muestras");
    })
    .subscribe((estado) => {
      if (este !== canal || !["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(estado) || !S.conectado) return;
      clearTimeout(rehaciendo);
      rehaciendo = setTimeout(() => S.conectado && este === canal && abrirCanal(), 5000);
    });
  canal = este;
}
// Lo último y las muestras del día. Se llama al empezar y al volver a la pestaña (por si se perdió algún aviso).
async function traer() {
  const desde = new Date(Date.now() - 864e5).toISOString();
  const [estado, muestras] = await Promise.all([
    db.from("servidor_estado").select("equipo, fecha, datos").eq("equipo", EQUIPO).maybeSingle(),
    db.from("servidor_muestras").select("fecha, cpu, ram, temp, baja, sube").eq("equipo", EQUIPO).gte("fecha", desde).order("fecha").limit(2000),
  ]);
  const e = estado.error || muestras.error;
  S.error = !e ? "" : /servidor_(estado|muestras)/.test(e.message) && /exist|find|schema/i.test(e.message)
    ? "Falta pegar supabase/migrations/0028_servidor.sql en el SQL Editor de Supabase." : e.message;
  S.muestras = muestras.data ?? [];
  // Lo «en vivo» parte con las muestras de los últimos 10 minutos, así el gráfico no empieza vacío.
  const hace10 = Date.now() - RANGOS.vivo.ms;
  S.vivo = S.muestras.filter((m) => Date.parse(m.fecha) >= hace10).map((m) => ({ ...m, t: Date.parse(m.fecha) }));
  if (estado.data) { anotarSenal(estado.data, false); recibir(estado.data, true); }
  else avisar("estado");
}
function recibir(fila, sinPunto) {
  if (S.estado && Date.parse(fila.fecha) <= Date.parse(S.estado.fecha)) return; // uno viejo que llegó tarde
  // La edad se cuenta con el reloj de este equipo desde que llegó (así un reloj del PC adelantado no lo da por caído);
  // solo la primera vez, sin nada con qué comparar, se usa la hora que trae.
  S.recibido = S.estado ? Date.now() : Math.min(Date.now(), Date.parse(fila.fecha));
  S.estado = fila;
  const d = fila.datos ?? {}, t = Date.parse(fila.fecha);
  if (!sinPunto || !S.vivo.length) {
    S.vivo.push({ t, cpu: d.cpu, ram: pct(d.ram), temp: d.temp, baja: d.red?.baja, sube: d.red?.sube });
    const corte = Date.now() - RANGOS.vivo.ms - 60_000;
    while (S.vivo.length && S.vivo[0].t < corte) S.vivo.shift();
  }
  avisar("estado");
}
function avisar(que) {
  revisarLinea();
  for (const f of oyentes) f(que);
}
// Cada ventana se anota aquí. Si la ventana ya no está en la página (se rearmó el apartado), se borra sola.
function escuchar(v, dibujar) {
  const f = (que) => {
    if (!v.isConnected) { if (v.dataset.puesta) oyentes.delete(f); return; }
    v.dataset.puesta = "1";
    try { dibujar(que); } catch (e) { console.error(e); }
  };
  oyentes.add(f);
  return () => { conectarServidor(); f("datos"); };
}

// ¿Responde? Si el último aviso es más viejo que 4 vueltas (mín. 25 s), se da por caído. Se revisa cada segundo.
const edad = () => (S.estado ? Date.now() - S.recibido : Infinity);
export const enLinea = () => !!S.estado && edad() < Math.max(25_000, 4 * 1000 * (S.estado.datos?.intervalo ?? 5));
function revisarLinea() {
  const ahora = S.estado ? enLinea() : null;
  if (ahora !== S.enLinea) { S.enLinea = ahora; document.dispatchEvent(new CustomEvent("insignias")); }
}
setInterval(() => { if (S.conectado) { vigilar(); if (!document.hidden) revisarLinea(); for (const f of oyentes) f("tic"); } }, 1000);
// El vigilante: si pasan 12 s sin nada, se pregunta directo a la base (cada 10 s). Si allá hay algo más nuevo, el
// servidor estaba bien y lo que se cayó fue el aviso en tiempo real: se rehace. Así «Sin señal» solo sale si la
// base confirma que el servidor dejó de mandar.
let ultimaConsulta = 0;
async function vigilar() {
  if (document.hidden || !S.estado || edad() < 12_000 || Date.now() - ultimaConsulta < 10_000) return;
  ultimaConsulta = Date.now();
  const { data } = await db.from("servidor_estado").select("equipo, fecha, datos").eq("equipo", EQUIPO).maybeSingle();
  if (data && S.estado && Date.parse(data.fecha) > Date.parse(S.estado.fecha)) { anotarSenal(data, false); recibir(data); abrirCanal(); }
}
// Escondida más de un minuto se corta el canal (paso 4 del gestor cómodo): su señal cada 5 s era lo que más gastaba. Al
// volver se rehace y se lee lo último; se mira cuánto pasó, porque un aparato dormido congela los relojes.
const ESCONDIDA = 60_000;
let escondida = 0, corte = 0;
function cortarCanal() {
  clearTimeout(rehaciendo);
  const viejo = canal;
  canal = null;
  if (viejo) db.removeChannel(viejo);
}
document.addEventListener("visibilitychange", () => {
  clearTimeout(corte);
  if (document.hidden) { escondida = Date.now(); corte = setTimeout(cortarCanal, ESCONDIDA); return; }
  if (!S.conectado) return;
  if (!canal || Date.now() - escondida >= ESCONDIDA) abrirCanal();
  traer();
});
db.auth.onAuthStateChange((evento) => {
  if (evento !== "SIGNED_OUT") return;
  clearTimeout(rehaciendo);
  if (canal) db.removeChannel(canal);
  olvidarSenal();
  Object.assign(S, { estado: null, muestras: [], vivo: [], error: "", conectado: false, enLinea: null, recibido: 0 });
  canal = null;
});

// Lo que pide tu atención, para la insignia de la barra (carcasa.js).
export function pendienteDelServidor() {
  conectarServidor();
  if (!S.estado) return null;
  if (!enLinea()) return { n: 1, tono: "alerta", texto: `El servidor no responde desde hace ${duracion(edad())}` };
  const p = problemas();
  return p.length ? { n: p.length, tono: p.some((x) => x.grave) ? "alerta" : "aviso", texto: p.map((x) => x.texto).join(" · ") } : null;
}
function problemas() {
  const d = S.estado?.datos ?? {}, p = [];
  for (const s of d.servicios ?? []) if (!s.activo && s.estado !== "unknown") p.push({ grave: s.estado === "failed", texto: `${s.nombre} ${s.estado === "failed" ? "falló" : "está detenido"}` });
  for (const x of d.discos ?? []) if (x.usado / x.total >= UMBRAL.disco[0] / 100) p.push({ grave: x.usado / x.total >= UMBRAL.disco[1] / 100, texto: `El disco ${x.punto} está al ${Math.round(100 * x.usado / x.total)}%` });
  if (d.temp >= UMBRAL.temp[0]) p.push({ grave: d.temp >= UMBRAL.temp[1], texto: `Está a ${Math.round(d.temp)} °C` });
  if (d.actualizaciones?.reiniciar) p.push({ texto: "Pide reiniciar" });
  if (d.fallidas?.length) p.push({ texto: d.fallidas.length === 1 ? `La unidad ${d.fallidas[0]} falló` : `${d.fallidas.length} unidades fallaron` });
  return p;
}

// ---------- ayudas ----------
// Desde cuánto un número es «alto» (aviso) y «muy alto» (alerta).
const UMBRAL = { cpu: [75, 92], ram: [80, 92], disco: [80, 92], temp: [75, 88] };
const nivel = (clave, x) => (x == null ? "" : x >= UMBRAL[clave][1] ? "alerta" : x >= UMBRAL[clave][0] ? "aviso" : "");
const pct = (x) => (x?.total ? Math.round((1000 * x.usada) / x.total) / 10 : null);
const num = (x, d = 0) => (x == null ? "—" : x.toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d }));
export function bytes(b, d = 1) {
  if (b == null) return "—";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return `${num(b, i && b < 100 ? d : 0)} ${u[i]}`;
}
export function duracion(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d} d ${h % 24} h` : h ? `${h} h ${m % 60} min` : `${m} min`;
}
// «hace 3 h» o «en 12 min», según si ya pasó.
const cuando = (iso) => { if (!iso) return "—"; const ms = Date.parse(iso) - Date.now(); return ms >= 0 ? `en ${duracion(ms)}` : `hace ${duracion(-ms)}`; };
const horaDe = (t, conSegundos) => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", ...(conSegundos && { second: "2-digit" }) });
const svg = (tag, attrs = {}) => { const x = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v); return x; };
// Un número que va subiendo o bajando hasta el nuevo (en vez de saltar). Respeta «reducir movimiento».
function cifra(b, meta, formato) {
  const desde = Number(b.dataset.valor ?? meta);
  b.dataset.valor = meta ?? "";
  if (meta == null) return (b.textContent = "—");
  if (desde === meta || isNaN(desde) || matchMedia("(prefers-reduced-motion: reduce)").matches) return (b.textContent = formato(meta));
  const t0 = performance.now(), paso = (t) => {
    const k = Math.min(1, (t - t0) / 600), e = 1 - (1 - k) ** 3;
    b.textContent = formato(desde + (meta - desde) * e);
    if (k < 1 && b.dataset.valor === String(meta)) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
// Si la base dice que algo falla (ej. falta pegar el SQL), lo cuenta la cabecera y las demás ventanas esperan.
const sinDatos = () => !!S.error;

// ---------- la cabecera ----------
export function cabeceraServidor(v) {
  v.classList.add("srv-cabecera");
  const punto = el("span", { className: "srv-pulso" }), estado = el("b"), nombre = el("h3"), detalle = el("p", { className: "srv-detalle" });
  const datos = el("dl", { className: "srv-datos" });
  const fila = (titulo) => { const dd = el("dd"); datos.append(el("div", {}, el("dt", { textContent: titulo }), dd)); return dd; };
  const encendido = fila("Encendido"), ip = fila("Tailscale"), visto = fila("Último aviso");
  const pasos = el("div", { className: "srv-pasos", hidden: true },
    el("p", {}, "Todavía no llega nada del servidor. Para conectarlo, en el servidor, dentro de la carpeta del repo:"),
    el("ol", {}, el("li", {}, el("code", { textContent: "sudo -u claude node estado-servidor/conectar.mjs" })),
      el("li", {}, el("code", { textContent: "sudo bash estado-servidor/instalar.sh" }))));
  v.append(el("div", { className: "srv-titulo" }, el("div", { className: "srv-insignia" }, icono("chip")),
    el("div", {}, el("div", { className: "srv-nombre" }, nombre, el("span", { className: "srv-estado" }, punto, estado)), detalle)), datos, pasos);
  const explicacion = pasos.firstChild, porDefecto = explicacion.textContent;
  return escuchar(v, (que) => {
    explicacion.textContent = S.error || porDefecto;
    pasos.lastChild.hidden = !!S.error;
    const d = S.estado?.datos, vivo = enLinea();
    v.dataset.linea = !S.estado ? "nada" : vivo ? "si" : "no";
    estado.textContent = !S.estado ? "Esperando" : vivo ? "En línea" : "Sin señal";
    visto.textContent = S.estado ? `hace ${duracion(edad())}` : "—";
    pasos.hidden = !!S.estado && !S.error;
    if (que === "tic" || !d) return;
    nombre.textContent = d.equipo ? d.equipo[0].toUpperCase() + d.equipo.slice(1) : "Servidor";
    detalle.textContent = [d.sistema, d.modelo?.replace(/\((R|TM)\)|CPU|Processor|@.*$/gi, "").replace(/\s+/g, " ").trim(), d.nucleos && `${d.nucleos} núcleos`].filter(Boolean).join(" · ");
    encendido.textContent = d.arranque ? duracion(Date.now() - Date.parse(d.arranque)) : "—";
    ip.textContent = d.tailscale?.ip ?? "—";
  });
}

// ---------- los medidores ----------
// Un arco de 240° (como un velocímetro) con el número al centro. Su color dice si está bien, alto o muy alto.
function medidor(nombre, ic) {
  const valor = svg("circle", { cx: 50, cy: 50, r: 40, pathLength: 100, class: "valor" });
  const arco = svg("svg", { viewBox: "0 0 100 100", class: "arco", "aria-hidden": "true" });
  arco.append(svg("circle", { cx: 50, cy: 50, r: 40, pathLength: 100, class: "pista" }), valor);
  const b = el("b"), unidad = el("span"), sub = el("small"), marca = el("span", { className: "srv-marca" });
  const caja = el("div", { className: "srv-medidor", role: "meter", ariaLabel: nombre, ariaValueMin: 0, ariaValueMax: 100 },
    el("div", { className: "srv-arco" }, arco, el("div", { className: "srv-cifra" }, b, unidad)),
    el("div", { className: "srv-pie" }, el("span", { className: "srv-nombre-medidor" }, icono(ic), nombre), sub, marca));
  return {
    caja,
    poner({ fraccion, valor: x, formato, unidad: u, detalle, tono }) {
      const f = Math.max(0, Math.min(1, fraccion ?? 0));
      valor.style.strokeDashoffset = 66.667 * (1 - f);
      caja.dataset.tono = tono || "";
      caja.ariaValueNow = Math.round(f * 100);
      cifra(b, x, formato);
      unidad.textContent = u;
      sub.textContent = detalle ?? "";
      marca.replaceChildren(...(tono ? [icono("alerta"), tono === "alerta" ? "Muy alto" : "Alto"] : []));
    },
  };
}
export function medidoresServidor(v) {
  v.classList.add("srv-medidores");
  const m = { cpu: medidor("Procesador", "chip"), ram: medidor("Memoria", "base"), disco: medidor("Disco", "caja"), temp: medidor("Temperatura", "fuego") };
  v.append(...Object.values(m).map((x) => x.caja));
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const d = S.estado?.datos ?? {}, disco = d.discos?.[0], dPct = disco && (100 * disco.usado) / disco.total;
    v.classList.toggle("apagado", !enLinea());
    m.cpu.poner({ fraccion: d.cpu / 100, valor: d.cpu, formato: (x) => num(x), unidad: "%", tono: nivel("cpu", d.cpu),
      detalle: d.carga ? `Carga ${num(d.carga[0], 2)}` : "" });
    m.ram.poner({ fraccion: pct(d.ram) / 100, valor: pct(d.ram), formato: (x) => num(x), unidad: "%", tono: nivel("ram", pct(d.ram)),
      detalle: d.ram ? `${bytes(d.ram.usada)} de ${bytes(d.ram.total)}` : "" });
    m.disco.poner({ fraccion: dPct / 100, valor: dPct ?? null, formato: (x) => num(x), unidad: "%", tono: nivel("disco", dPct),
      detalle: disco ? `${bytes(disco.total - disco.usado, 0)} libres` : "" });
    // La temperatura se dibuja de 30 a 100 °C: así 45 °C (lo normal) se ve como un arco corto.
    m.temp.poner({ fraccion: d.temp != null && (d.temp - 30) / 70, valor: d.temp ?? null, formato: (x) => num(x), unidad: "°C", tono: nivel("temp", d.temp),
      detalle: d.temp == null ? "Sin sensor" : d.temp < UMBRAL.temp[0] ? "Normal" : "Revisa la ventilación" });
  });
}

// ---------- la historia (gráficos) ----------
const RANGOS = {
  vivo: { nombre: "En vivo", ms: 10 * 60_000, corte: 20_000, eje: ["hace 10 min", "ahora"] },
  hora: { nombre: "1 hora", ms: 3_600_000, corte: 180_000, eje: ["hace 1 h", "ahora"] },
  dia: { nombre: "24 horas", ms: 864e5, corte: 900_000, eje: ["hace 24 h", "ahora"], juntar: 5 * 60_000 },
};
const GRAFICOS = [
  { nombre: "Procesador", series: [{ clave: "cpu", nombre: "Procesador" }], dominio: [0, 100], formato: (x) => `${num(x)} %` },
  { nombre: "Memoria", series: [{ clave: "ram", nombre: "Memoria" }], dominio: [0, 100], formato: (x) => `${num(x)} %` },
  { nombre: "Temperatura", series: [{ clave: "temp", nombre: "Temperatura" }], formato: (x) => `${num(x)} °C` },
  { nombre: "Red", series: [{ clave: "baja", nombre: "Baja" }, { clave: "sube", nombre: "Sube" }], formato: (x) => `${bytes(x)}/s`, desdeCero: true },
];
// Los puntos de un rango: en vivo, lo que llegó cada 5 s; si no, las muestras de a minuto (las del día, juntadas de a 5 min).
function puntos(rango) {
  const r = RANGOS[rango], desde = Date.now() - r.ms;
  if (rango === "vivo") return S.vivo.filter((p) => p.t >= desde);
  const lista = S.muestras.map((m) => ({ ...m, t: Date.parse(m.fecha) })).filter((p) => p.t >= desde);
  if (!r.juntar) return lista;
  const grupos = new Map();
  for (const p of lista) { const k = Math.floor(p.t / r.juntar); (grupos.get(k) ?? grupos.set(k, []).get(k)).push(p); }
  return [...grupos.values()].map((g) => {
    const o = { t: g.at(-1).t };
    for (const k of ["cpu", "ram", "temp", "baja", "sube"]) { const xs = g.map((p) => p[k]).filter((x) => x != null); o[k] = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }
    return o;
  });
}
// Un número «redondo» para el techo del gráfico (12 → 20, 340 → 500, 1300 → 2000).
const techo = (x) => { if (!(x > 0)) return 1; const p = 10 ** Math.floor(Math.log10(x)), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };

function grafico(def) {
  const ancho = 300, alto = 100;
  const plano = svg("svg", { viewBox: `0 0 ${ancho} ${alto}`, preserveAspectRatio: "none", class: "srv-plano", "aria-hidden": "true" });
  const rejilla = svg("g", { class: "rejilla" }), capas = def.series.map((s, i) => {
    const g = svg("g", { class: `serie s${i}` }), area = svg("path", { class: "area" }), linea = svg("path", { class: "linea", "vector-effect": "non-scaling-stroke" });
    g.append(area, linea);
    return { ...s, area, linea, g };
  });
  plano.append(rejilla, ...capas.map((c) => c.g));
  const etiquetas = el("div", { className: "srv-ejes" }), cruz = el("div", { className: "srv-cruz", hidden: true });
  const globo = el("div", { className: "srv-globo", hidden: true, role: "status" });
  const puntosHover = capas.map((_, i) => el("i", { className: `srv-punto s${i}`, hidden: true }));
  const lienzo = el("div", { className: "srv-lienzo" }, plano, etiquetas, cruz, ...puntosHover, globo);
  const valor = el("b"), pie = el("div", { className: "srv-eje-x" }, el("span"), el("span"));
  const leyenda = def.series.length > 1 ? el("div", { className: "srv-leyenda" }, ...def.series.map((s, i) => el("span", {}, el("i", { className: `s${i}` }), s.nombre))) : "";
  const caja = el("figure", { className: "srv-grafico" },
    el("figcaption", {}, el("span", { textContent: def.nombre }), leyenda, valor), lienzo, pie);
  let estado = { lista: [], x: () => 0, y: () => 0 };

  lienzo.onpointermove = (e) => {
    const { lista, x, desde, hasta } = estado;
    if (!lista.length) return;
    const caja = lienzo.getBoundingClientRect(), t = desde + ((e.clientX - caja.left) / caja.width) * (hasta - desde);
    const p = lista.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
    const fx = x(p.t) / ancho;
    cruz.hidden = globo.hidden = false;
    cruz.style.left = fx * 100 + "%";
    capas.forEach((c, i) => {
      const h = puntosHover[i];
      h.hidden = p[c.clave] == null;
      if (!h.hidden) { h.style.left = fx * 100 + "%"; h.style.top = (estado.y(p[c.clave]) / alto) * 100 + "%"; }
    });
    globo.replaceChildren(el("small", { textContent: horaDe(p.t, estado.rango === "vivo") }),
      ...capas.map((c, i) => el("span", {}, capas.length > 1 ? el("i", { className: `s${i}` }) : "", capas.length > 1 ? c.nombre + " " : "", el("b", { textContent: p[c.clave] == null ? "—" : def.formato(p[c.clave]) }))));
    globo.classList.toggle("izquierda", fx > 0.6);
    globo.style.left = fx * 100 + "%";
  };
  lienzo.onpointerleave = () => { cruz.hidden = globo.hidden = true; puntosHover.forEach((h) => (h.hidden = true)); };

  return {
    caja,
    poner(rango, actual) {
      const r = RANGOS[rango], hasta = Date.now(), desde = hasta - r.ms, lista = puntos(rango);
      const xs = lista.flatMap((p) => def.series.map((s) => p[s.clave])).filter((v) => v != null);
      let [min, max] = def.dominio ?? [def.desdeCero ? 0 : Math.floor((Math.min(...xs, 40) - 5) / 10) * 10, 0];
      if (!def.dominio) max = def.desdeCero ? techo(Math.max(...xs, 0) * 1.1) : Math.ceil((Math.max(...xs, 60) + 5) / 10) * 10;
      const x = (t) => ((t - desde) / (hasta - desde)) * ancho, y = (v) => alto - ((v - min) / (max - min || 1)) * alto;
      estado = { lista, x, y, desde, hasta, rango };
      // La línea se corta donde faltan datos (el servidor estuvo apagado), en vez de unir los dos lados con una recta.
      for (const c of capas) {
        let d = "", area = "", tramo = [], previo = null;
        const cerrar = () => {
          if (tramo.length) {
            d += tramo.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
            area += `M${tramo[0][0].toFixed(1)} ${alto}` + tramo.map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`).join("") + `L${tramo.at(-1)[0].toFixed(1)} ${alto}Z`;
          }
          tramo = [];
        };
        for (const p of lista) {
          if (p[c.clave] == null || (previo && p.t - previo > r.corte)) cerrar();
          if (p[c.clave] != null) tramo.push([x(p.t), y(p[c.clave])]);
          previo = p.t;
        }
        cerrar();
        c.linea.setAttribute("d", d);
        c.area.setAttribute("d", capas.length > 1 ? "" : area);
      }
      rejilla.replaceChildren(...[0, 0.5, 1].map((k) => svg("line", { x1: 0, x2: ancho, y1: alto * k, y2: alto * k, "vector-effect": "non-scaling-stroke" })));
      etiquetas.replaceChildren(...[max, (min + max) / 2, min].map((v, i) => el("span", { style: `top:${i * 50}%`, textContent: def.formato(v) })));
      pie.children[0].textContent = r.eje[0];
      pie.children[1].textContent = r.eje[1];
      const ahora = def.series.map((s) => actual?.[s.clave]);
      valor.textContent = ahora.every((v) => v == null) ? "" : def.series.length > 1
        ? ahora.map((v, i) => `${i ? "↑" : "↓"} ${v == null ? "—" : def.formato(v)}`).join("  ") : def.formato(ahora[0]);
      caja.classList.toggle("vacio-grafico", !xs.length);
    },
  };
}
export function historiaServidor(v) {
  let rango = "vivo";
  try { rango = localStorage.getItem("servidor-rango") in RANGOS ? localStorage.getItem("servidor-rango") : "vivo"; } catch {}
  const botones = Object.entries(RANGOS).map(([k, r]) => el("button", { type: "button", textContent: r.nombre, onclick: () => elegir(k) }));
  const selector = el("div", { className: "segmento", role: "group", ariaLabel: "Cuánto tiempo mostrar" }, ...botones);
  v.querySelector("h3")?.append(selector);
  v.sub.remove();
  const graficos = GRAFICOS.map(grafico);
  const nada = el("p", { className: "vacio", textContent: "Los gráficos se llenan solos cuando el servidor empieza a mandar datos." });
  v.append(el("div", { className: "srv-graficos" }, ...graficos.map((g) => g.caja)), nada);
  const dibujar = () => {
    botones.forEach((b, i) => b.setAttribute("aria-pressed", Object.keys(RANGOS)[i] === rango));
    const d = S.estado?.datos, actual = d && enLinea() ? { cpu: d.cpu, ram: pct(d.ram), temp: d.temp, baja: d.red?.baja, sube: d.red?.sube } : null;
    graficos.forEach((g) => g.poner(rango, actual));
    nada.hidden = !!(S.vivo.length || S.muestras.length);
  };
  function elegir(k) { rango = k; try { localStorage.setItem("servidor-rango", k); } catch {} dibujar(); }
  let ultimo = 0;
  return escuchar(v, (que) => {
    if (sinDatos(v)) return;
    // Con «En vivo» el gráfico corre solo cada 5 s, aunque no llegue nada (así se ve cuándo se detuvo).
    if (que === "tic" && (rango !== "vivo" || Date.now() - ultimo < 5000)) return;
    ultimo = Date.now();
    dibujar();
  });
}

// ---------- servicios y contenedores ----------
const ESTADOS = { active: "Activo", inactive: "Detenido", failed: "Falló", activating: "Partiendo", deactivating: "Deteniéndose", reloading: "Recargando", unknown: "No está" };
const CONTENEDOR = { running: "Corriendo", exited: "Detenido", restarting: "Reiniciando", paused: "En pausa", created: "Creado", dead: "Caído" };
const tonoDe = (activo, estado) => (activo ? "bien" : ["failed", "dead", "restarting"].includes(estado) ? "alerta" : "apagado");
const filaEstado = (nombre, detalle, texto, tono) => el("li", { className: "srv-fila" },
  el("span", { className: "srv-luz " + tono }), el("span", { className: "srv-que" }, el("b", { textContent: nombre }), el("small", { textContent: detalle })),
  el("span", { className: "srv-chapa " + tono, textContent: texto }));
export function serviciosServidor(v) {
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const d = S.estado?.datos ?? {}, sv = d.servicios ?? [], cs = d.contenedores;
    v.sub.textContent = sv.length ? `${sv.filter((s) => s.activo).length} de ${sv.length} activos` : "";
    const fallidas = d.fallidas ?? [];
    v.replaceChildren(v.firstChild,
      fallidas.length ? el("div", { className: "srv-fallidas" }, el("h4", { className: "srv-sub", textContent: "Con falla" }),
        el("ul", { className: "srv-lista" }, ...fallidas.map((u) => filaEstado(u.replace(/\.service$/, ""), u, "Falló", "alerta"))),
        el("p", { className: "vacio", textContent: "Si ya no sirve, se limpia con: sudo systemctl reset-failed" + (fallidas.length === 1 ? " " + fallidas[0] : "") })) : "",
      sv.length ? el("ul", { className: "srv-lista" }, ...sv.map((s) => filaEstado(s.nombre, s.unidad, ESTADOS[s.estado] ?? s.estado, tonoDe(s.activo, s.estado))))
        : el("p", { className: "vacio", textContent: "Sin datos todavía." }),
      cs ? el("h4", { className: "srv-sub", textContent: `Contenedores${cs.length ? ` · ${cs.filter((c) => c.estado === "running").length} corriendo` : ""}` }) : "",
      cs ? (cs.length ? el("ul", { className: "srv-lista" }, ...cs.map((c) => filaEstado(c.nombre, c.cpu != null && c.estado === "running" ? `${c.imagen} · ${num(c.cpu, 1)} % · ${c.memoria ?? ""}` : c.imagen, CONTENEDOR[c.estado] ?? c.estado, tonoDe(c.estado === "running", c.estado))))
        : el("p", { className: "vacio", textContent: "Ningún contenedor todavía. Aquí aparecerán Uptime Kuma, Forgejo y los demás." })) : "");
  });
}

// ---------- el sistema ----------
export function sistemaServidor(v) {
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const d = S.estado?.datos;
    if (!d) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Sin datos todavía." }));
    const b = d.bateria, a = d.actualizaciones;
    const filas = [
      ["Carga", d.carga && `${d.carga.map((x) => num(x, 2)).join(" · ")}`, "1, 5 y 15 minutos"],
      ["Red ahora", d.red && `↓ ${bytes(d.red.baja)}/s · ↑ ${bytes(d.red.sube)}/s`],
      ["Desde que prendió", d.red && `↓ ${bytes(d.red.total_baja)} · ↑ ${bytes(d.red.total_sube)}`],
      ["Disco ahora", d.disco_io && `lee ${bytes(d.disco_io.baja)}/s · escribe ${bytes(d.disco_io.sube)}/s`],
      ["Memoria en caché", d.ram?.cache != null && bytes(d.ram.cache), "Lo que Linux guarda por si lo vuelve a necesitar; se suelta solo si falta memoria"],
      ["Swap", d.swap && `${bytes(d.swap.usada)} de ${bytes(d.swap.total)}`],
      ["Procesos", d.n_procesos && num(d.n_procesos)],
      ["Conectados", d.sesiones && (d.sesiones.length ? d.sesiones.map((x) => `${x.usuario} (${x.origen ?? x.terminal})`).join(", ") : "Nadie"), "Sesiones abiertas (who): SSH, la tele..."],
      ...(d.discos ?? []).slice(1).map((x) => [`Disco ${x.punto}`, `${bytes(x.usado)} de ${bytes(x.total)}`]),
      ["Batería", b && `${b.nivel}% · ${({ Charging: "cargando", Discharging: "¡usando batería!", Full: "llena", "Not charging": "enchufado, sin cargar" })[b.estado] ?? (b.enchufado ? "enchufado" : b.estado ?? "")}`,
        b?.estado === "Discharging" ? "alerta" : ""],
      ["Actualizaciones", a && (a.pendientes ? `${a.pendientes} pendientes${a.seguridad ? ` (${a.seguridad} de seguridad)` : ""}` : "Al día"), a?.seguridad ? "aviso" : ""],
      ["Reinicio", a?.reiniciar ? "Pide reiniciar" : null, "aviso"],
      ["Kernel", d.kernel],
    ].filter(([, valor]) => valor);
    v.replaceChildren(v.firstChild, el("dl", { className: "srv-tabla" }, ...filas.map(([k, valor, extra]) =>
      el("div", { className: ["alerta", "aviso"].includes(extra) ? "tono-" + extra : "" }, el("dt", { textContent: k, title: ["alerta", "aviso"].includes(extra) ? "" : extra ?? "" }), el("dd", { textContent: valor })))));
  });
}

// ---------- los procesos ----------
export function procesosServidor(v) {
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const ps = S.estado?.datos?.procesos ?? [], tope = Math.max(10, ...ps.map((p) => p.cpu));
    v.replaceChildren(v.firstChild, ps.length ? el("ol", { className: "srv-procesos" }, ...ps.map((p) => {
      const barra = el("i");
      barra.style.width = (100 * p.cpu) / tope + "%";
      return el("li", {}, el("span", { className: "srv-proceso", textContent: p.nombre, title: p.nombre }), el("span", { className: "srv-barra" }, barra),
        el("b", { textContent: `${num(p.cpu, 1)} %` }), el("small", { textContent: `${num(p.ram, 1)} % mem` }));
    })) : el("p", { className: "vacio", textContent: "Sin datos todavía." }));
  });
}

// ---------- tu red (Tailscale) ----------
// Primero cómo se conecta el servidor (cable, wifi, Tailscale) y después los otros equipos de tu Tailscale.
const TIPO_RED = { cable: "Cable", wifi: "Wifi", tailscale: "Tailscale", otra: "Red" };
export function redServidor(v) {
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const t = S.estado?.datos?.tailscale, ifs = S.estado?.datos?.interfaces;
    v.sub.textContent = t ? (t.estado === "Running" ? "Tailscale conectado" : t.estado) : "";
    v.replaceChildren(v.firstChild,
      ifs?.length ? el("ul", { className: "srv-lista" }, ...ifs.map((i) => filaEstado(`${TIPO_RED[i.tipo]}${i.ip ? " · " + i.ip : ""}`,
        i.nombre + (i.senal != null ? ` · señal ${i.senal} dBm` : ""), i.arriba ? "Conectado" : "Sin conexión", i.arriba ? "bien" : "apagado"))) : "",
      el("h4", { className: "srv-sub", textContent: "Tus equipos (Tailscale)" }),
      !t ? el("p", { className: "vacio", textContent: "Sin datos de Tailscale." })
        : el("ul", { className: "srv-lista" }, ...t.pares.map((p) => filaEstado(p.nombre, p.so ?? "", p.en_linea ? "En línea" : "Apagado", p.en_linea ? "bien" : "apagado"))));
  });
}

// ---------- tareas programadas (timers de systemd) ----------
// Lo que el servidor hace solo y cuándo: los respaldos, las actualizaciones, la limpieza... La próxima primero.
export function tareasServidor(v) {
  return escuchar(v, (que) => {
    if (que === "muestras" || sinDatos(v)) return;
    if (que === "tic" && Date.now() % 30_000 > 1000) return; // los «en 12 min» se ponen al día cada 30 s
    const ts = S.estado?.datos?.timers;
    v.sub.textContent = ts?.length ? `${ts.length}` : "";
    v.replaceChildren(v.firstChild, !ts ? el("p", { className: "vacio", textContent: "Sin datos todavía." })
      : el("ul", { className: "srv-lista srv-tareas" }, ...ts.map((x) => el("li", { className: "srv-fila" },
        el("span", { className: "srv-luz " + (x.proxima ? "bien" : "apagado") }),
        el("span", { className: "srv-que", title: x.unidad }, el("b", { textContent: x.nombre ?? x.unidad }), el("small", { textContent: `${x.nombre && x.nombre !== x.unidad ? x.unidad + " · " : ""}última: ${x.ultima ? cuando(x.ultima) : "nunca"}` })),
        el("span", { className: "srv-chapa", textContent: x.proxima ? cuando(x.proxima) : "sin fecha", title: x.proxima ? new Date(x.proxima).toLocaleString("es-CL") : "" })))));
  });
}

// ---------- los archivos (paso 137b) ----------
// La web no puede entrar al servidor: deja un pedido en servidor_pedidos y el servidor lo contesta en la misma fila
// (mira cada 3 s; cada 1 s mientras estás navegando). Aquí se pregunta seguido hasta que llega la respuesta.
// El servidor solo muestra sus carpetas permitidas y nunca abre lo que parece secreto (estado-servidor/archivos.mjs).
const FALTA_TABLA = "Falta pegar supabase/migrations/0029_servidor_archivos.sql en el SQL Editor de Supabase.";
async function pedirAlServidor(tipo, ruta = null) {
  if (S.estado && !enLinea()) throw new Error("El servidor no está respondiendo: no se pueden ver sus archivos ahora.");
  const { data, error } = await db.from("servidor_pedidos").insert({ equipo: EQUIPO, tipo, ruta }).select("id").single();
  if (error) throw new Error(/servidor_pedidos/.test(error.message) && /exist|find|schema/i.test(error.message) ? FALTA_TABLA : error.message);
  const limite = Date.now() + 20_000;
  for (let espera = 300; Date.now() < limite; espera = Math.min(1000, espera + 150)) {
    await new Promise((ok) => setTimeout(ok, espera));
    const r = await db.from("servidor_pedidos").select("respondido, respuesta, error").eq("id", data.id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (r.data?.respondido) {
      db.from("servidor_pedidos").delete().eq("id", data.id).then(() => {}); // ya se leyó: no se deja el contenido en la base
      if (r.data.error) throw new Error(r.data.error);
      return r.data.respuesta;
    }
  }
  throw new Error(enLinea() ? "El servidor no contestó. ¿Está corriendo la versión nueva del panel (estado-servidor)?" : "El servidor no está respondiendo.");
}

const fechaCorta = (iso) => {
  const d = new Date(iso), hoy = new Date();
  return d.toDateString() === hoy.toDateString() ? d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("es-CL", { day: "numeric", month: "short", ...(d.getFullYear() !== hoy.getFullYear() && { year: "numeric" }) });
};
const iconoDe = (e) => (e.protegido ? "candado" : e.tipo === "carpeta" ? "carpeta" : /\.(png|jpe?g|gif|webp|svg)$/i.test(e.nombre) ? "imagen" : "trabajo");
const padreDe = (ruta) => ruta.replace(/\/[^/]+\/?$/, "") || "/";

export function archivosServidor(v) {
  v.classList.add("srv-archivos");
  let ruta = "";             // "" = las carpetas de arriba (las permitidas)
  try { ruta = localStorage.getItem("servidor-ruta") ?? ""; } catch {}
  let raices = [], abierto = null, pidiendoLista = 0, pidiendoArchivo = 0; // el último pedido de cada clase gana
  const cache = new Map(), atras = [];

  const boton = (ic, titulo, accion) => el("button", { type: "button", className: "srv-boton-icono", title: titulo, ariaLabel: titulo, onclick: accion }, icono(ic));
  const bAtras = boton("flecha", "Atrás", () => atras.length && ir(atras.pop(), true));
  const bSubir = boton("flecha", "Subir una carpeta", () => ir(subir(ruta)));
  const bRecargar = boton("repetir", "Volver a pedir", () => ir(ruta, true, true));
  bAtras.classList.add("izq"); bSubir.classList.add("arriba");
  const migas = el("nav", { className: "srv-migas", ariaLabel: "Ruta" });
  const lista = el("div", { className: "srv-lista-archivos" });
  const vista = el("section", { className: "srv-vista", hidden: true });
  const aviso = el("p", { className: "srv-aviso-archivos", hidden: true, role: "status" });
  v.append(el("div", { className: "srv-barra-archivos" }, bAtras, bSubir, migas, bRecargar), aviso,
    el("div", { className: "srv-explorador" }, lista, vista));
  avisar("Esperando al servidor…");

  // Subir desde una carpeta permitida vuelve a la lista de permitidas.
  const subir = (r) => (!r || raices.includes(r) ? "" : padreDe(r));

  async function ir(nueva, sinHistoria, forzar) {
    if (!sinHistoria && nueva !== ruta) atras.push(ruta);
    ruta = nueva;
    try { localStorage.setItem("servidor-ruta", ruta); } catch {}
    cerrarVista();
    dibujarMigas();
    const clave = ruta || "/";
    if (!forzar && cache.has(clave)) return dibujarLista(cache.get(clave));
    const yo = ++pidiendoLista;
    lista.setAttribute("aria-busy", "true");
    avisar(enLinea() ? "Pidiéndole la carpeta al servidor…" : "El servidor no está respondiendo: no se pueden ver sus archivos ahora.", !enLinea());
    try {
      const r = await pedirAlServidor(ruta ? "carpeta" : "raices", ruta || null);
      if (!ruta) raices = r.entradas.map((e) => e.nombre);
      cache.set(clave, r);
      if (yo === pidiendoLista) { avisar(""); dibujarLista(r); }
    } catch (e) {
      if (yo !== pidiendoLista) return;
      avisar(e.message, true);
      // Una carpeta que ya no existe (o que dejó de estar permitida) vuelve a las de arriba la próxima vez.
      if (ruta) try { localStorage.removeItem("servidor-ruta"); } catch {}
      if (!cache.has(clave)) lista.replaceChildren();
    } finally { if (yo === pidiendoLista) lista.removeAttribute("aria-busy"); }
  }
  function avisar(texto, malo) { aviso.hidden = !texto; aviso.textContent = texto; aviso.classList.toggle("malo", !!malo); }

  function dibujarMigas() {
    bAtras.disabled = !atras.length; bSubir.disabled = !ruta;
    const raiz = raices.find((r) => ruta === r || ruta.startsWith(r + "/"));
    const partes = [["Servidor", ""]];
    if (ruta) {
      const base = raiz ?? ruta;
      partes.push([base, base]);
      let acum = base;
      for (const p of ruta.slice(base.length).split("/").filter(Boolean)) { acum += "/" + p; partes.push([p, acum]); }
    }
    migas.replaceChildren(...partes.flatMap(([nombre, r], i) => [i ? el("span", { className: "srv-sep", textContent: "/", ariaHidden: "true" }) : "",
      i === partes.length - 1 ? el("b", { textContent: nombre, ariaCurrent: "page" }) : el("button", { type: "button", textContent: nombre, onclick: () => ir(r) })]));
  }

  function dibujarLista(r) {
    const entradas = r.entradas ?? [];
    if (!entradas.length) return lista.replaceChildren(el("p", { className: "vacio", textContent: "Esta carpeta está vacía." }));
    lista.replaceChildren(
      el("div", { className: "srv-archivo cabeza", ariaHidden: "true" }, el("span"), el("span", { textContent: "Nombre" }), el("span", { textContent: "Tamaño" }), el("span", { textContent: "Modificado" })),
      ...entradas.map((e) => {
        const destino = ruta ? `${ruta}/${e.nombre}` : e.nombre;
        const fila = el("button", { type: "button", className: "srv-archivo" + (e.protegido ? " protegido" : ""), disabled: !!(e.protegido || e.error || e.tipo === "otro"),
          title: e.protegido ? "Protegido: puede tener claves, no se muestra" : e.enlace ? `Enlace${e.enlace === "roto" ? " roto" : ""} · ${e.permisos ?? ""} · ${e.dueno ?? ""}` : `${e.permisos ?? ""} · ${e.dueno ?? ""}`,
          onclick: () => (e.tipo === "carpeta" ? ir(destino) : abrir(destino, fila)) },
        el("span", { className: "srv-ic " + e.tipo }, icono(iconoDe(e))),
        el("span", { className: "srv-nom", textContent: e.nombre + (e.enlace ? " ↗" : "") }),
        el("span", { className: "srv-tam", textContent: e.protegido ? "protegido" : e.tipo === "carpeta" ? (e.dentro == null ? "" : `${e.dentro} ${e.dentro === 1 ? "cosa" : "cosas"}`) : bytes(e.tamano) }),
        el("span", { className: "srv-mod", textContent: e.modificado ? fechaCorta(e.modificado) : "" }));
        fila.dataset.ruta = destino;
        return fila;
      }),
      r.cortado ? el("p", { className: "vacio", textContent: `Se muestran ${entradas.length} de ${r.total}.` }) : "");
    if (abierto) lista.querySelector(`[data-ruta="${CSS.escape(abierto)}"]`)?.classList.add("elegido");
  }

  async function abrir(destino, fila) {
    lista.querySelectorAll(".elegido").forEach((x) => x.classList.remove("elegido"));
    fila?.classList.add("elegido");
    abierto = destino;
    vista.hidden = false;
    v.classList.add("con-vista");
    // Paso 238: el archivo tarda lo que tarde el servidor en contestar; mientras, el logo del asistente (carga.js).
    const c = cargando();
    vista.replaceChildren(c);
    const yo = ++pidiendoArchivo, sigue = () => yo === pidiendoArchivo && abierto === destino;
    try {
      const a = await pedirAlServidor("archivo", destino);
      trasLaCarga(c, () => {
        if (!sigue()) return;
        try { dibujarVista(a); } catch (e) { vista.replaceChildren(cabezaVista(destino.split("/").pop()), el("p", { className: "srv-aviso-archivos malo", textContent: e.message })); }
      });
    } catch (e) { trasLaCarga(c, () => { if (sigue()) vista.replaceChildren(cabezaVista(destino.split("/").pop()), el("p", { className: "srv-aviso-archivos malo", textContent: e.message })); }); }
  }
  function cerrarVista() { abierto = null; vista.hidden = true; v.classList.remove("con-vista"); }
  const cabezaVista = (nombre, ...extra) => el("header", { className: "srv-vista-cabeza" },
    el("b", { textContent: nombre, title: nombre }), ...extra, boton("no", "Cerrar", () => { cerrarVista(); lista.querySelectorAll(".elegido").forEach((x) => x.classList.remove("elegido")); }));

  function dibujarVista(a) {
    const blob = () => a.clase === "texto" ? new Blob([a.texto], { type: "text/plain;charset=utf-8" })
      : new Blob([Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0))], { type: a.mime });
    const descargar = a.clase === "texto" || a.clase === "imagen" ? el("button", { type: "button", className: "srv-boton-texto", textContent: "Descargar", onclick: () => {
      const enlace = el("a", { href: URL.createObjectURL(blob()), download: a.nombre });
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 5000);
    } }) : "";
    const copiar = el("button", { type: "button", className: "srv-boton-texto", textContent: "Copiar ruta", onclick: async () => {
      try { await navigator.clipboard.writeText(a.ruta); copiar.textContent = "Copiada"; setTimeout(() => (copiar.textContent = "Copiar ruta"), 1500); } catch {}
    } });
    const datosArchivo = el("p", { className: "srv-vista-datos", textContent: [bytes(a.tamano), `modificado ${new Date(a.modificado).toLocaleString("es-CL")}`, a.permisos, a.dueno].join(" · ") });
    let cuerpo;
    if (a.clase === "texto") {
      const lineas = a.texto.split("\n");
      if (lineas.at(-1) === "") lineas.pop();
      cuerpo = el("div", { className: "srv-codigo", tabIndex: 0, ariaLabel: `Contenido de ${a.nombre}` },
        el("pre", { className: "srv-numeros", ariaHidden: "true", textContent: lineas.map((_, i) => i + 1).join("\n") }),
        el("pre", { className: "srv-texto", textContent: lineas.join("\n") }));
    } else if (a.clase === "imagen") {
      cuerpo = el("div", { className: "srv-imagen" }, el("img", { src: `data:${a.mime};base64,${a.base64}`, alt: a.nombre }));
    } else {
      cuerpo = el("p", { className: "vacio", textContent: a.clase === "grande" ? "Es una imagen demasiado grande para mostrarla aquí." : "No es un archivo de texto: no se puede mostrar aquí." });
    }
    vista.replaceChildren(cabezaVista(a.nombre, copiar, descargar), datosArchivo,
      a.cortado ? el("p", { className: "srv-aviso-archivos", textContent: `Es largo: se muestran los primeros ${bytes(a.texto.length)} de ${bytes(a.tamano)}.` }) : "", cuerpo);
  }

  let empezo = false;
  return escuchar(v, (que) => {
    // Se pide la primera carpeta cuando ya se sabe si el servidor está en línea (así el aviso dice lo correcto).
    if (empezo || (!S.estado && !S.error)) return;
    empezo = true;
    if (S.error) return avisar(S.error, true);
    // Si se partió dentro de una carpeta, primero se piden las de arriba (para saber dónde termina la ruta).
    const inicio = ruta;
    pedirAlServidor("raices").then((r) => { raices = r.entradas.map((e) => e.nombre); cache.set("/", r); }).catch(() => {})
      .finally(() => ir(inicio && raices.some((x) => inicio === x || inicio.startsWith(x + "/")) ? inicio : "", true));
  });
}
