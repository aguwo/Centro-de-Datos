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
//   las ventanas            cabecera, medidores, historia, servicios, sistema, procesos y red (se anotan en widgets.js)
import { db, el } from "./base.js";
import { icono } from "./dibujos.js";

const EQUIPO = "servidor";
const S = { estado: null, muestras: [], vivo: [], error: "", conectado: false, enLinea: null };
const oyentes = new Set();
let canal = null;

// ---------- los datos ----------
export async function conectarServidor() {
  if (S.conectado) return;
  S.conectado = true;
  canal = db.channel("servidor")
    .on("postgres_changes", { event: "*", schema: "public", table: "servidor_estado" }, ({ new: fila }) => fila?.equipo === EQUIPO && recibir(fila))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "servidor_muestras" }, ({ new: m }) => {
      if (m?.equipo !== EQUIPO) return;
      S.muestras.push(m);
      avisar("muestras");
    })
    .subscribe();
  await traer();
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
  if (estado.data) recibir(estado.data, true);
  else avisar("estado");
}
function recibir(fila, sinPunto) {
  if (S.estado && Date.parse(fila.fecha) <= Date.parse(S.estado.fecha)) return; // uno viejo que llegó tarde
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
const edad = () => (S.estado ? Date.now() - Date.parse(S.estado.fecha) : Infinity);
export const enLinea = () => !!S.estado && edad() < Math.max(25_000, 4 * 1000 * (S.estado.datos?.intervalo ?? 5));
function revisarLinea() {
  const ahora = S.estado ? enLinea() : null;
  if (ahora !== S.enLinea) { S.enLinea = ahora; document.dispatchEvent(new CustomEvent("insignias")); }
}
setInterval(() => { if (S.conectado) { revisarLinea(); for (const f of oyentes) f("tic"); } }, 1000);
document.addEventListener("visibilitychange", () => { if (S.conectado && !document.hidden) traer(); });
db.auth.onAuthStateChange((evento) => {
  if (evento !== "SIGNED_OUT") return;
  if (canal) db.removeChannel(canal);
  Object.assign(S, { estado: null, muestras: [], vivo: [], error: "", conectado: false, enLinea: null });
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
    v.replaceChildren(v.firstChild,
      sv.length ? el("ul", { className: "srv-lista" }, ...sv.map((s) => filaEstado(s.nombre, s.unidad, ESTADOS[s.estado] ?? s.estado, tonoDe(s.activo, s.estado))))
        : el("p", { className: "vacio", textContent: "Sin datos todavía." }),
      cs ? el("h4", { className: "srv-sub", textContent: `Contenedores${cs.length ? ` · ${cs.filter((c) => c.estado === "running").length} corriendo` : ""}` }) : "",
      cs ? (cs.length ? el("ul", { className: "srv-lista" }, ...cs.map((c) => filaEstado(c.nombre, c.imagen, CONTENEDOR[c.estado] ?? c.estado, tonoDe(c.estado === "running", c.estado))))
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
      ["Swap", d.swap && `${bytes(d.swap.usada)} de ${bytes(d.swap.total)}`],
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
export function redServidor(v) {
  return escuchar(v, (que) => {
    if (que === "tic" || que === "muestras" || sinDatos(v)) return;
    const t = S.estado?.datos?.tailscale;
    v.sub.textContent = t ? (t.estado === "Running" ? "Conectado" : t.estado) : "";
    v.replaceChildren(v.firstChild, !t ? el("p", { className: "vacio", textContent: "Sin datos de Tailscale." })
      : el("ul", { className: "srv-lista" }, ...t.pares.map((p) => filaEstado(p.nombre, p.so ?? "", p.en_linea ? "En línea" : "Apagado", p.en_linea ? "bien" : "apagado"))));
  });
}
