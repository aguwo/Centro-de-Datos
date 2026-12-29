// Lo que se mide del servidor (paso 137). Corre en el servidor (Linux): lee /proc, /sys y algunos comandos.
//
// Las funciones leerX(texto) solo traducen texto a números: no tocan el sistema, así se prueban solas.
// medir(antes) junta todo y devuelve { datos, marca }: datos es lo que va a la base (servidor_estado.datos) y
// marca lo que hace falta para calcular el uso de CPU y la velocidad de la red en la próxima vuelta.
//
// Lo lento (servicios, contenedores, Tailscale, actualizaciones) se pide cada LENTO ms; entre medio se repite lo último.
// Si algo no se puede leer (no hay batería, no hay Docker), queda en null y la web simplemente no lo muestra.
import { readFileSync, readdirSync, existsSync, statfsSync } from "node:fs";
import { execFile } from "node:child_process";
import os from "node:os";

export const LENTO = 30_000;

// Los servicios que se vigilan: [nombre que se ve, unidades de systemd]. Con varias («ssh.socket|ssh») basta que una esté activa.
// Se cambian sin tocar el código con la variable SERVICIOS="Tailscale=tailscaled,SSH=ssh.socket|ssh,...".
export const SERVICIOS = [
  ["Tailscale", "tailscaled"], ["SSH", "ssh.socket|ssh"], ["Docker", "docker"], ["Claude", "claude-remote"],
  ["Firewall", "ufw"], ["Spotify", "tele-spotify"], ["Actualizaciones", "unattended-upgrades"], ["Este panel", "estado-servidor"],
];
export const leerServiciosDeTexto = (t) => t.split(",").map((x) => x.split("=").map((s) => s.trim())).filter(([n, u]) => n && u);

// Las redes que no cuentan para la velocidad: la propia (lo), las de Docker y la de Tailscale (su tráfico ya pasa por el wifi o el cable).
const VIRTUALES = /^(lo|docker\d*|br-|veth|tailscale|virbr|tun)/;

// ---------- traducir texto a números (sin tocar el sistema) ----------

// /proc/stat: la línea «cpu» suma el tiempo de todos los núcleos. idle + iowait = tiempo sin hacer nada.
export function leerStat(texto) {
  const c = texto.split("\n").find((l) => l.startsWith("cpu "))?.trim().split(/\s+/).slice(1).map(Number);
  if (!c) return null;
  const total = c.slice(0, 8).reduce((a, b) => a + b, 0);
  return { total, libre: c[3] + (c[4] ?? 0) };
}
// El % de CPU entre dos lecturas de /proc/stat.
export function usoCpu(a, b) {
  if (!a || !b || b.total <= a.total) return null;
  return redondo(100 * (1 - (b.libre - a.libre) / (b.total - a.total)), 1);
}

// /proc/meminfo, en kB. «Disponible» es lo que de verdad se puede usar (cuenta el caché que se puede soltar).
export function leerMeminfo(texto) {
  const m = Object.fromEntries(texto.split("\n").map((l) => /^(\w+):\s+(\d+)/.exec(l)).filter(Boolean).map(([, k, v]) => [k, +v * 1024]));
  if (!m.MemTotal) return null;
  const disponible = m.MemAvailable ?? m.MemFree + (m.Cached ?? 0);
  return { ram: { usada: m.MemTotal - disponible, total: m.MemTotal, cache: (m.Cached ?? 0) + (m.Buffers ?? 0) },
    swap: m.SwapTotal ? { usada: m.SwapTotal - (m.SwapFree ?? 0), total: m.SwapTotal } : null };
}

// /proc/net/dev: bytes recibidos y enviados, sumando las redes de verdad.
export function leerRed(texto) {
  let baja = 0, sube = 0;
  for (const l of texto.split("\n").slice(2)) {
    const [nombre, resto] = l.split(":");
    if (!resto || VIRTUALES.test(nombre.trim())) continue;
    const c = resto.trim().split(/\s+/).map(Number);
    baja += c[0]; sube += c[8];
  }
  return { baja, sube };
}
// Bytes por segundo entre dos lecturas de la red.
export function velocidad(a, b, ms) {
  if (!a || !b || ms <= 0) return null;
  const v = (x, y) => Math.max(0, Math.round(((y - x) * 1000) / ms));
  return { baja: v(a.baja, b.baja), sube: v(a.sube, b.sube) };
}

// /etc/os-release: el nombre bonito del sistema («Ubuntu 26.04 LTS»).
export const leerSistema = (texto) => /^PRETTY_NAME="?([^"\n]+)"?/m.exec(texto)?.[1] ?? null;

// Las temperaturas de /sys/class/thermal, en milésimas de grado. Se queda con la del procesador si está; si no, la más alta.
export function elegirTemperatura(zonas) {
  const validas = zonas.map(([tipo, t]) => [tipo, +t / 1000]).filter(([, t]) => t > 0 && t < 125);
  if (!validas.length) return null;
  const cpu = validas.find(([tipo]) => /x86_pkg|cpu|soc|coretemp|k10temp/i.test(tipo));
  return redondo(cpu ? cpu[1] : Math.max(...validas.map(([, t]) => t)), 1);
}

// systemctl is-active a b c: una línea por unidad, en el mismo orden.
export function leerServicios(lista, salida) {
  const unidades = lista.flatMap(([, u]) => u.split("|"));
  const estado = new Map(unidades.map((u, i) => [u, salida.split("\n")[i]?.trim() || "unknown"]));
  return lista.map(([nombre, u]) => {
    const suyas = u.split("|").map((x) => [x, estado.get(x)]);
    const activa = suyas.find(([, e]) => e === "active");
    const [unidad, e] = activa ?? suyas.find(([, e]) => e !== "inactive" && e !== "unknown") ?? suyas[0];
    return { nombre, unidad, activo: e === "active", estado: e };
  });
}

// docker ps -a --format '{{json .}}': un JSON por línea.
export function leerContenedores(salida) {
  return salida.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    .map((c) => ({ nombre: c.Names, imagen: c.Image, estado: c.State, detalle: c.Status }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// tailscale status --json: si está conectado, su IP y los otros equipos de tu red.
export function leerTailscale(json) {
  const s = JSON.parse(json);
  return {
    estado: s.BackendState, ip: s.Self?.TailscaleIPs?.find((x) => x.includes(".")) ?? null,
    pares: Object.values(s.Peer ?? {}).map((p) => ({ nombre: p.HostName, en_linea: !!p.Online, so: p.OS }))
      .sort((a, b) => b.en_linea - a.en_linea || a.nombre.localeCompare(b.nombre)),
  };
}

// /var/lib/update-notifier/updates-available: «12 updates can be applied immediately. 5 of these updates are standard security updates.»
// (en español también, si el sistema está en español).
export function leerActualizaciones(texto) {
  const numeros = [...texto.matchAll(/(\d+)\s+(?:of these|de estas|updates?|actualizaci)/gi)].map((m) => +m[1]);
  const seguridad = /(\d+)[^.\n]*(?:security|seguridad)/i.exec(texto);
  return { pendientes: numeros[0] ?? 0, seguridad: seguridad ? +seguridad[1] : 0 };
}

// ps -eo pid,pcpu,pmem,comm --sort=-pcpu: los que más gastan. El comando va al final porque puede tener espacios («tmux: server»).
export function leerProcesos(salida, n = 5) {
  return salida.split("\n").slice(1).map((l) => l.trim().split(/\s+/)).filter((c) => c.length >= 4)
    .map((c) => ({ pid: +c[0], nombre: c.slice(3).join(" "), cpu: +c[1], ram: +c[2] }))
    .filter((p) => p.nombre !== "ps").slice(0, n);
}

// Las partes de una app tipo Chrome (Spotify, Chromium, Electron) se llaman todas igual; --type dice cuál es cuál.
const PARTES = [
  [/--type=renderer/, "pantalla"], [/--type=gpu-process/, "gráficos"], [/--type=zygote/, "lanzador"],
  [/--type=crashpad-handler/, "informe de fallas"], [/NetworkService/, "red"], [/StorageService/, "almacenamiento"],
  [/AudioService/, "audio"], [/CdmService/, "protección de contenido (DRM)"], [/OnDeviceModel/, "modelo local"],
  [/--type=utility/, "utilidad"], [/--type=/, "auxiliar"],
];
// Nombres claros para lo que corre en el servidor. Si no se reconoce, queda el nombre del proceso tal cual.
const CONOCIDOS = [
  [/\/claude\/versions\/|^claude$/, () => "Claude Code"], [/estado-servidor\/enviar\.mjs/, () => "Este panel"],
  [/^kworker\//, () => "Kernel (kworker)"], [/^Xwayland$/, () => "Xwayland (pantalla de la tele)"],
  [/^cage$/, () => "cage (kiosco de la tele)"], [/^pipewire(-pulse)?$/, () => "PipeWire (audio)"],
  [/^wireplumber$/, () => "WirePlumber (audio)"], [/^tailscaled$/, () => "Tailscale"], [/^dockerd$/, () => "Docker"],
  [/^containerd/, () => "Docker (containerd)"], [/^tmux/, () => "tmux (sesión de Claude)"],
];
// Junta los procesos de una misma app («Spotify · pantalla», «Spotify · red»… → «Spotify (10)») sumando CPU y RAM,
// y devuelve los n que más gastan. Un proceso solo queda con su nombre tal cual.
export function agruparProcesos(lista, n = 5) {
  const grupos = new Map();
  for (const p of lista) {
    const clave = p.nombre.replace(/ · .*$| \(.*\)$/, ""); // «Kernel (kworker)» ×171 → «Kernel (171)»
    const g = grupos.get(clave) ?? { nombres: [], cpu: 0, ram: 0 };
    g.nombres.push(p.nombre); g.cpu += p.cpu; g.ram += p.ram;
    grupos.set(clave, g);
  }
  return [...grupos].map(([clave, g]) => ({ nombre: g.nombres.length > 1 ? `${clave} (${g.nombres.length})` : g.nombres[0],
    cpu: redondo(g.cpu, 1), ram: redondo(g.ram, 1) }))
    .sort((a, b) => b.cpu - a.cpu || b.ram - a.ram).slice(0, n);
}

// comm = nombre corto del proceso; args = línea de comando completa. Solo se usa para elegir el nombre:
// la línea de comando NO se manda a la base (puede traer direcciones de sesión o claves).
export function nombrarProceso(comm, args = "") {
  const app = /\/spotify\/|^spotify$/.test(args.split(" ")[0] ?? "") || comm === "spotify" ? "Spotify"
    : /chrom/i.test(comm) ? "Chromium" : null;
  if (app) return /--type=/.test(args) ? `${app} · ${PARTES.find(([r]) => r.test(args))[1]}` : `${app} (principal)`;
  const c = CONOCIDOS.find(([r]) => r.test(comm) || r.test(args.split(" ").slice(0, 2).join(" ")));
  return c ? c[1]() : comm;
}

// /proc/diskstats: sectores (de 512 bytes) leídos y escritos, sumando solo los discos enteros (no particiones, ni loop, ni dm).
export function leerDiscoIO(texto) {
  let lee = 0, escribe = 0;
  for (const l of texto.split("\n")) {
    const c = l.trim().split(/\s+/);
    if (c.length < 10 || !/^(nvme\d+n\d+|sd[a-z]+|vd[a-z]+|mmcblk\d+)$/.test(c[2])) continue;
    lee += +c[5] * 512; escribe += +c[9] * 512;
  }
  return { baja: lee, sube: escribe }; // con los mismos nombres que la red, para reutilizar velocidad()
}

// Nombres claros para las tareas programadas (timers de systemd). Las que no estén aquí quedan con su nombre técnico.
// Al agregar un timer propio en el servidor, súmalo aquí.
export const TAREAS = {
  "revision-semanal": "Revisión semanal del centro de datos (Martita)",
  "apt-daily": "Buscar actualizaciones", "apt-daily-upgrade": "Instalar actualizaciones de seguridad",
  "update-notifier-download": "Bajar datos de actualizaciones", "update-notifier-motd": "Avisar si hay versión nueva de Ubuntu",
  "snapd.snap-repair": "Reparaciones de snap", "ua-timer": "Ubuntu Pro (estado)", "motd-news": "Noticias de Ubuntu al entrar",
  "fwupd-refresh": "Buscar firmware nuevo", "dpkg-db-backup": "Copia de la lista de paquetes",
  "logrotate": "Rotar registros (logs)", "systemd-tmpfiles-clean": "Limpiar archivos temporales", "man-db": "Índice de manuales",
  "fstrim": "Optimizar el SSD (TRIM)", "e2scrub_all": "Revisar el sistema de archivos ext4", "xfs_scrub_all": "Revisar discos XFS",
  "sysstat-collect": "Medir uso del sistema (sysstat)", "sysstat-summary": "Resumen diario de uso (sysstat)", "sysstat-rotate": "Rotar datos de sysstat",
  "apport-autoreport": "Enviar informes de fallos",
};
// systemctl list-timers --all -o json: las tareas programadas, la próxima primero. Los tiempos vienen en microsegundos.
export function leerTimers(json) {
  const us = (x) => (x ? new Date(x / 1000).toISOString() : null);
  return JSON.parse(json).map((t) => { const unidad = t.unit.replace(/\.timer$/, "");
    return { unidad, nombre: TAREAS[unidad] ?? unidad, proxima: us(t.next), ultima: us(t.last), activa: t.activates }; })
    .sort((a, b) => (a.proxima ?? "9") .localeCompare(b.proxima ?? "9"));
}

// systemctl --failed --plain --no-legend: «spotify-prueba.service loaded failed failed descripción...».
export const leerFallidas = (salida) => salida.split("\n").map((l) => l.trim().split(/\s+/)[0]).filter((u) => u && u.includes("."));

// who: «agustin  pts/0  2026-12-03 10:12 (100.64.1.2)». Quién está conectado y desde dónde.
export function leerSesiones(salida) {
  return salida.split("\n").filter(Boolean).map((l) => {
    const m = /^(\S+)\s+(\S+)\s+(\d{4}-\d\d-\d\d \d\d:\d\d)(?:\s+\((.*)\))?/.exec(l);
    return m && { usuario: m[1], terminal: m[2], desde: m[3], origen: m[4] ?? null };
  }).filter(Boolean);
}

// ip -j addr: las conexiones de verdad (sin lo, docker ni veth) con su IPv4 y si están arriba.
export function leerInterfaces(json, wireless = "") {
  const senal = Object.fromEntries(wireless.split("\n").slice(2).map((l) => /^\s*(\S+):\s+\S+\s+\S+\s+(-?\d+)/.exec(l)).filter(Boolean).map(([, n, dbm]) => [n, +dbm]));
  return JSON.parse(json).filter((i) => !/^(lo|docker\d*|br-|veth|virbr)/.test(i.ifname)).map((i) => ({
    nombre: i.ifname, arriba: i.operstate === "UP" || (i.operstate === "UNKNOWN" && i.flags?.includes("UP")),
    ip: i.addr_info?.find((a) => a.family === "inet")?.local ?? null,
    tipo: /^wl/.test(i.ifname) ? "wifi" : /^tailscale/.test(i.ifname) ? "tailscale" : /^(en|eth)/.test(i.ifname) ? "cable" : "otra",
    senal: senal[i.ifname] ?? null,
  }));
}

// docker stats --no-stream: CPU y memoria de cada contenedor, para agregarlos a su fila.
export function leerDockerStats(salida) {
  return Object.fromEntries(salida.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    .map((s) => [s.Name, { cpu: parseFloat(s.CPUPerc) || 0, memoria: s.MemUsage?.split("/")[0]?.trim() ?? null }]));
}

const redondo = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d;

// /proc/PID/stat: tiempo de CPU gastado desde que arrancó (usuario + sistema), en ticks. El nombre va entre paréntesis
// y puede traer espacios o paréntesis, así que se cuenta desde el último «)»: ahí utime y stime son los campos 12 y 13.
export function leerTicks(texto) {
  const c = texto.slice(texto.lastIndexOf(")") + 2).split(" ");
  const t = +c[11] + +c[12];
  return texto.includes(")") && Number.isFinite(t) ? t : null;
}
const TICKS = 100; // CLK_TCK de Linux (getconf CLK_TCK): ticks por segundo

// %CPU de un proceso en el último intervalo, como lo cuenta top (100% = un núcleo entero). ps -o pcpu, en cambio, es el
// promedio desde que arrancó el proceso: uno que trabaja a ratos (la voz de Martita) parecía gastar siempre.
// Sin vuelta anterior (la primera medición) devuelve null; uno que nació entre vueltas cuenta todo lo que gastó.
export function cpuEnIntervalo(antes, ahora, ms) {
  if (antes === undefined || ahora == null || !(ms > 0)) return null;
  return redondo(Math.max(0, ahora - (antes ?? 0)) / TICKS / (ms / 1000) * 100, 1);
}

// Los 5 que más gastan, con nombre claro. /proc/PID/cmdline separa los argumentos con \0; si el proceso ya terminó, queda vacío.
// ticksAntes = Map pid → ticks de la vuelta anterior; devuelve también los de esta, para la próxima.
async function procesos(ticksAntes, ms) {
  const ticks = new Map();
  const lista = leerProcesos((await correr("ps", ["-eo", "pid,pcpu,pmem,comm", "--sort=-pcpu"])) ?? "", Infinity).map(({ pid, nombre, cpu, ram }) => {
    const t = leerTicks(leer(`/proc/${pid}/stat`) ?? "");
    if (t != null) ticks.set(pid, t);
    const real = ticksAntes ? cpuEnIntervalo(ticksAntes.has(pid) ? ticksAntes.get(pid) : null, t, ms) : null;
    return { nombre: nombrarProceso(nombre, (leer(`/proc/${pid}/cmdline`) ?? "").replaceAll("\0", " ").trim()), cpu: real ?? cpu, ram };
  });
  return { lista: agruparProcesos(lista), ticks };
}

// ---------- leer el sistema ----------
const leer = (ruta) => { try { return readFileSync(ruta, "utf8"); } catch { return null; } };
const correr = (cmd, args) => new Promise((ok) =>
  execFile(cmd, args, { timeout: 8000, maxBuffer: 1 << 20 }, (error, stdout) => ok(error && !stdout ? null : stdout)));
const intentar = async (f) => { try { return await f(); } catch { return null; } };

function temperatura() {
  const base = "/sys/class/thermal";
  const zonas = (readdirSync(base, { withFileTypes: true })).filter((d) => d.name.startsWith("thermal_zone"))
    .map((d) => [leer(`${base}/${d.name}/type`)?.trim() ?? "", leer(`${base}/${d.name}/temp`)]).filter(([, t]) => t);
  return elegirTemperatura(zonas);
}

function bateria() {
  const base = "/sys/class/power_supply";
  const todas = readdirSync(base);
  const bat = todas.find((n) => n.startsWith("BAT"));
  if (!bat) return null;
  const ac = todas.find((n) => /^(AC|ADP|ACAD)/.test(n));
  return { nivel: +leer(`${base}/${bat}/capacity`), estado: leer(`${base}/${bat}/status`)?.trim() ?? null,
    enchufado: ac ? leer(`${base}/${ac}/online`)?.trim() === "1" : null };
}

function disco(punto) {
  const s = statfsSync(punto);
  return { punto, usado: (s.blocks - s.bfree) * s.bsize, total: s.blocks * s.bsize };
}

async function lento(lista) {
  const [servicios, contenedores, tailscale, actualizaciones, timers, fallidas, sesiones, interfaces, stats, arranques] = await Promise.all([
    intentar(async () => leerServicios(lista, (await correr("systemctl", ["is-active", ...lista.flatMap(([, u]) => u.split("|"))])) ?? "")),
    intentar(async () => { const s = await correr("docker", ["ps", "-a", "--format", "{{json .}}"]); return s === null ? null : leerContenedores(s); }),
    intentar(async () => leerTailscale(await correr("tailscale", ["status", "--json"]))),
    intentar(async () => ({ ...leerActualizaciones(leer("/var/lib/update-notifier/updates-available") ?? ""), reiniciar: existsSync("/run/reboot-required") })),
    intentar(async () => leerTimers(await correr("systemctl", ["list-timers", "--all", "-o", "json"]))),
    intentar(async () => leerFallidas((await correr("systemctl", ["--failed", "--plain", "--no-legend"])) ?? "")),
    intentar(async () => {
      const usuarios = new Map((leer("/etc/passwd") ?? "").split("\n").map((l) => l.split(":")).filter((c) => c.length > 2).map((c) => [c[2], c[0]]));
      return leerSesiones((await correr("who", [])) ?? "").map((x) => ({ ...x, usuario: usuarios.get(x.usuario) ?? x.usuario }));
    }),
    intentar(async () => leerInterfaces(await correr("ip", ["-j", "addr"]), leer("/proc/net/wireless") ?? "")),
    intentar(async () => leerDockerStats((await correr("docker", ["stats", "--no-stream", "--format", "{{json .}}"])) ?? "")),
    intentar(async () => leerArranques(await correr("systemctl", ["show", ...REINICIABLES.map((s) => `${s}.service`), "-p", "Id,ActiveState,ActiveEnterTimestamp", "--timestamp=unix"]))),
  ]);
  if (contenedores && stats) for (const c of contenedores) Object.assign(c, stats[c.nombre] ?? {});
  const discos = ["/", ...(process.env.DISCOS ?? "").split(",").map((d) => d.trim()).filter(Boolean)].map((p) => intentar(() => disco(p)));
  return { arranques, servicios, contenedores, tailscale, actualizaciones, timers, fallidas, sesiones, interfaces, discos: (await Promise.all(discos)).filter(Boolean) };
}

// Cuándo partió cada servicio que la web puede pedir reiniciar (los de docs/js/cosas.js), en ms: con eso, el botón se quita
// aunque se haya reiniciado desde otro lado. Solo los que corren.
export const REINICIABLES = ["martita", "martita-voz", "martita-oido", "estado-servidor", "archivos"];
export function leerArranques(salida) {
  const van = {};
  for (const bloque of String(salida ?? "").split(/\n\s*\n/)) {
    const de = (k) => new RegExp(`^${k}=(.*)$`, "m").exec(bloque)?.[1] ?? "";
    const nombre = de("Id").replace(/\.service$/, ""), t = /^@(\d+)/.exec(de("ActiveEnterTimestamp"));
    if (nombre && t && de("ActiveState") === "active") van[nombre] = Number(t[1]) * 1000;
  }
  return van;
}

// Una medición. antes = la marca de la vuelta anterior (o nada, la primera vez).
export async function medir(antes = {}) {
  const ahora = Date.now();
  const stat = leerStat(leer("/proc/stat") ?? ""), red = leerRed(leer("/proc/net/dev") ?? ""), io = leerDiscoIO(leer("/proc/diskstats") ?? "");
  const lista = process.env.SERVICIOS ? leerServiciosDeTexto(process.env.SERVICIOS) : SERVICIOS;
  const toca = !antes.lento || ahora - antes.lento.en >= LENTO;
  const l = toca ? { ...(await lento(lista)), en: ahora } : antes.lento;
  const cpus = os.cpus();
  const memoria = leerMeminfo(leer("/proc/meminfo") ?? "");
  const red_total = red;
  const procs = await intentar(() => procesos(antes.ticks, ahora - (antes.en ?? ahora)));
  const datos = {
    equipo: os.hostname(), sistema: leerSistema(leer("/etc/os-release") ?? ""), kernel: os.release(),
    modelo: cpus[0]?.model?.replace(/\s+/g, " ").trim() ?? null, nucleos: cpus.length,
    arranque: new Date(ahora - os.uptime() * 1000).toISOString(),
    cpu: usoCpu(antes.stat, stat), carga: os.loadavg().map((x) => redondo(x, 2)),
    ram: memoria?.ram ?? null, swap: memoria?.swap ?? null,
    temp: await intentar(temperatura), bateria: await intentar(bateria),
    red: { ...(velocidad(antes.red, red_total, ahora - (antes.en ?? ahora)) ?? { baja: null, sube: null }), total_baja: red_total.baja, total_sube: red_total.sube },
    disco_io: velocidad(antes.io, io, ahora - (antes.en ?? ahora)),
    procesos: procs?.lista ?? null, n_procesos: await intentar(() => readdirSync("/proc").filter((x) => /^\d+$/.test(x)).length),
    discos: l.discos, servicios: l.servicios, contenedores: l.contenedores, tailscale: l.tailscale, actualizaciones: l.actualizaciones,
    timers: l.timers, fallidas: l.fallidas, sesiones: l.sesiones, interfaces: l.interfaces, arranques: l.arranques,
  };
  return { datos, marca: { stat, red: red_total, io, en: ahora, lento: l, ticks: procs?.ticks } };
}
