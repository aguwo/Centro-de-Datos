// Paso 137: el panel del servidor (lo que no necesita el sistema de verdad ni internet).
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerStat, usoCpu, leerMeminfo, leerRed, velocidad, leerSistema, elegirTemperatura, leerServicios,
  leerServiciosDeTexto, leerContenedores, leerTailscale, leerActualizaciones, leerProcesos, nombrarProceso, agruparProcesos, leerTicks, cpuEnIntervalo,
  leerDiscoIO, leerTimers, leerFallidas, leerSesiones, leerInterfaces, leerDockerStats } from "../estado-servidor/medir.mjs";
import { contestar, permisos, esBinario, leerRaices, MAX_TEXTO } from "../estado-servidor/archivos.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promedio, paraGrafico } from "../estado-servidor/enviar.mjs";

test("el uso de CPU sale de dos lecturas de /proc/stat", () => {
  const a = leerStat("cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 2 3 4\n");
  const b = leerStat("cpu  200 0 200 1300 200 0 0 0 0 0\n");
  assert.deepEqual(a, { total: 1000, libre: 800 });
  assert.equal(usoCpu(a, b), 22.2); // 900 más de tiempo, 700 de ellos sin hacer nada
  assert.equal(usoCpu(null, b), null); // la primera vuelta no hay con qué comparar
});

test("la memoria usada es la total menos la disponible (el caché no cuenta)", () => {
  const m = leerMeminfo("MemTotal:  8000 kB\nMemFree:  1000 kB\nMemAvailable:  6000 kB\nBuffers:  100 kB\nCached:  3000 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n");
  assert.deepEqual(m.ram, { usada: 2000 * 1024, total: 8000 * 1024, cache: 3100 * 1024 });
  assert.equal(m.swap, null);
});

test("la red suma solo las conexiones de verdad y da bytes por segundo", () => {
  const dev = (wlan) => `Inter-|   Receive\n face |bytes\n    lo: 999 0 0 0 0 0 0 0 999 0\n wlp2s0: ${wlan} 0 0 0 0 0 0 0 ${wlan / 2} 0\n` +
    ` docker0: 50 0 0 0 0 0 0 0 50 0\ntailscale0: 70 0 0 0 0 0 0 0 70 0\n vethabc: 5 0 0 0 0 0 0 0 5 0\n`;
  const a = leerRed(dev(1000)), b = leerRed(dev(3000));
  assert.deepEqual(a, { baja: 1000, sube: 500 });
  assert.deepEqual(velocidad(a, b, 2000), { baja: 1000, sube: 500 });
});

test("el sistema, la temperatura del procesador y las actualizaciones", () => {
  assert.equal(leerSistema('NAME="Ubuntu"\nPRETTY_NAME="Ubuntu 26.04 LTS"\n'), "Ubuntu 26.04 LTS");
  assert.equal(elegirTemperatura([["acpitz", "61000"], ["x86_pkg_temp", "48500"], ["iwlwifi", "-1"]]), 48.5);
  assert.equal(elegirTemperatura([["acpitz", "41000"], ["pch", "55000"]]), 55); // sin la del procesador, la más alta
  assert.equal(elegirTemperatura([]), null);
  assert.deepEqual(leerActualizaciones("12 updates can be applied immediately.\n5 of these updates are standard security updates.\n"), { pendientes: 12, seguridad: 5 });
  assert.deepEqual(leerActualizaciones(""), { pendientes: 0, seguridad: 0 });
});

test("los servicios: con varias unidades basta que una esté activa", () => {
  const lista = leerServiciosDeTexto("SSH=ssh.socket|ssh, Docker=docker,Claude=claude-remote");
  const s = leerServicios(lista, "inactive\nactive\nfailed\nactive\n");
  assert.deepEqual(s.map((x) => [x.nombre, x.unidad, x.activo, x.estado]),
    [["SSH", "ssh", true, "active"], ["Docker", "docker", false, "failed"], ["Claude", "claude-remote", true, "active"]]);
});

test("contenedores, Tailscale y procesos", () => {
  const c = leerContenedores('{"Names":"kuma","Image":"louislam/uptime-kuma:2","State":"running","Status":"Up 3 hours"}\nbasura\n');
  assert.deepEqual(c, [{ nombre: "kuma", imagen: "louislam/uptime-kuma:2", estado: "running", detalle: "Up 3 hours" }]);
  const t = leerTailscale(JSON.stringify({ BackendState: "Running", Self: { TailscaleIPs: ["100.101.102.103", "fd7a::1"] },
    Peer: { a: { HostName: "pc", Online: false, OS: "windows" }, b: { HostName: "iphone", Online: true, OS: "iOS" } } }));
  assert.equal(t.ip, "100.101.102.103");
  assert.deepEqual(t.pares.map((p) => p.nombre), ["iphone", "pc"]); // los conectados primero
  const p = leerProcesos("    PID %CPU %MEM COMMAND\n   10 12.5  3.1 node\n   11  1.0  0.0 ps\n   12  0.4  0.8 tmux: server\n");
  assert.deepEqual(p, [{ pid: 10, nombre: "node", cpu: 12.5, ram: 3.1 }, { pid: 12, nombre: "tmux: server", cpu: 0.4, ram: 0.8 }]);
});

test("la muestra de cada minuto promedia lo medido, sin contar lo que faltó", () => {
  const d = { cpu: 10, ram: { usada: 1, total: 4 }, temp: null, red: { baja: 100, sube: 20 } };
  assert.deepEqual(paraGrafico(d), { cpu: 10, ram: 25, temp: null, baja: 100, sube: 20 });
  assert.deepEqual(promedio([paraGrafico(d), { ...paraGrafico(d), cpu: 20, temp: 50 }]), { cpu: 15, ram: 25, temp: 50, baja: 100, sube: 20 });
});

test("cada proceso de Spotify y del servidor tiene un nombre claro", () => {
  const sp = "/snap/spotify/99/usr/share/spotify/spotify";
  assert.equal(nombrarProceso("spotify", sp), "Spotify (principal)");
  assert.equal(nombrarProceso("spotify", `${sp} --type=renderer --lang=es`), "Spotify · pantalla");
  assert.equal(nombrarProceso("spotify", `${sp} --type=gpu-process`), "Spotify · gráficos");
  assert.equal(nombrarProceso("spotify", `${sp} --type=utility --utility-sub-type=network.mojom.NetworkService`), "Spotify · red");
  assert.equal(nombrarProceso("spotify", `${sp} --type=utility --utility-sub-type=media.mojom.CdmServiceBroker`), "Spotify · protección de contenido (DRM)");
  assert.equal(nombrarProceso("spotify", `${sp} --type=zygote --no-sandbox`), "Spotify · lanzador");
  assert.equal(nombrarProceso("2.1.335", "/home/claude/.local/share/claude/versions/2.1.335 --print --sdk-url https://x/secreto"), "Claude Code");
  assert.equal(nombrarProceso("node", "node /home/claude/centro-de-datos/estado-servidor/enviar.mjs"), "Este panel");
  assert.equal(nombrarProceso("kworker/u88:2-i915", ""), "Kernel (kworker)");
  assert.equal(nombrarProceso("sshd", "sshd: agustin [priv]"), "sshd"); // lo desconocido queda tal cual, sin la línea de comando
});

test("el %CPU de cada proceso es el del último intervalo, no el promedio desde que arrancó", () => {
  // nombre con espacios y paréntesis: se cuenta desde el último «)»; utime 300 + stime 41
  assert.equal(leerTicks("446488 (python (voz) x) S 1 446488 446488 0 -1 4194560 9000 0 0 0 300 41 0 0 20 0 20 0"), 341);
  assert.equal(leerTicks(""), null);
  assert.equal(cpuEnIntervalo(341, 341, 5000), 0); // la voz esperando: 0%, aunque ps diga 17%
  assert.equal(cpuEnIntervalo(341, 741, 5000), 80); // 4 s de CPU en 5 s
  assert.equal(cpuEnIntervalo(null, 50, 5000), 10); // nació entre vueltas: cuenta todo lo que gastó
  assert.equal(cpuEnIntervalo(undefined, 50, 5000), null); // primera medición: no hay con qué comparar
  assert.equal(cpuEnIntervalo(500, 100, 5000), 0); // pid reusado por otro proceso: nunca negativo
});

test("los procesos de una misma app se juntan en una fila, sumando CPU y RAM", () => {
  const g = agruparProcesos([
    { nombre: "Spotify · pantalla", cpu: 10.9, ram: 2.8 }, { nombre: "Spotify · gráficos", cpu: 4.9, ram: 1.4 },
    { nombre: "Claude Code", cpu: 1.7, ram: 2.2 }, { nombre: "Spotify (principal)", cpu: 2.2, ram: 3.4 },
    { nombre: "Claude Code", cpu: 0.4, ram: 0.7 }, { nombre: "sshd", cpu: 0, ram: 0.1 },
  ], 2);
  assert.deepEqual(g, [{ nombre: "Spotify (3)", cpu: 18, ram: 7.6 }, { nombre: "Claude Code (2)", cpu: 2.1, ram: 2.9 }]);
  assert.deepEqual(agruparProcesos([{ nombre: "Spotify (principal)", cpu: 1, ram: 1 }]), [{ nombre: "Spotify (principal)", cpu: 1, ram: 1 }]);
});

test("disco, tareas programadas, unidades con falla, sesiones, redes y contenedores", () => {
  const ds = "259 0 nvme0n1 1 0 10 0 2 0 20 0 0 0 0\n259 1 nvme0n1p1 1 0 999 0 2 0 999 0 0 0 0\n7 0 loop0 1 0 999 0 1 0 999 0 0 0 0\n";
  assert.deepEqual(leerDiscoIO(ds), { baja: 5120, sube: 10240 }); // solo el disco entero, en bytes
  const t = leerTimers(JSON.stringify([{ unit: "b.timer", next: 2e15, last: 1e15, activates: "b.service" }, { unit: "a.timer", next: null, last: null, activates: "a.service" },
    { unit: "c.timer", next: 1.5e15, last: 0, activates: "c.service" }]));
  assert.deepEqual(t.map((x) => x.unidad), ["c", "b", "a"]); // la próxima primero; sin fecha al final
  assert.equal(t[1].proxima, new Date(2e12).toISOString());
  assert.equal(leerTimers(JSON.stringify([{ unit: "fstrim.timer", next: 1, last: 1 }]))[0].nombre, "Optimizar el SSD (TRIM)"); // nombre claro
  assert.equal(t[0].nombre, "c"); // sin nombre conocido, queda el técnico
  assert.deepEqual(leerFallidas("spotify-prueba.service loaded failed failed [systemd-run] /usr/bin/cage\n\n"), ["spotify-prueba.service"]);
  assert.deepEqual(leerSesiones("agustin  pts/0  2026-12-03 10:12 (100.64.1.2)\ntele  tty1  2026-12-02 22:57\n"),
    [{ usuario: "agustin", terminal: "pts/0", desde: "2026-12-03 10:12", origen: "100.64.1.2" }, { usuario: "tele", terminal: "tty1", desde: "2026-12-02 22:57", origen: null }]);
  const i = leerInterfaces(JSON.stringify([{ ifname: "lo", operstate: "UNKNOWN" }, { ifname: "wlo1", operstate: "UP", addr_info: [{ family: "inet", local: "192.168.0.20" }] },
    { ifname: "tailscale0", operstate: "UNKNOWN", flags: ["UP"], addr_info: [{ family: "inet6", local: "fd7a::1" }, { family: "inet", local: "100.101.102.103" }] }, { ifname: "docker0", operstate: "DOWN" }]),
    "Inter-| sta-|\n face | tus |\n  wlo1: 0000   55.  -55.  -256        0\n");
  assert.deepEqual(i, [{ nombre: "wlo1", arriba: true, ip: "192.168.0.20", tipo: "wifi", senal: -55 }, { nombre: "tailscale0", arriba: true, ip: "100.101.102.103", tipo: "tailscale", senal: null }]);
  assert.deepEqual(leerDockerStats('{"Name":"kuma","CPUPerc":"1.25%","MemUsage":"80MiB / 14GiB"}\n'), { kuma: { cpu: 1.25, memoria: "80MiB" } });
});

test("los archivos: solo se ve dentro de las carpetas permitidas y nunca lo secreto", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "srv-archivos-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const raiz = join(tmp, "servidor"), afuera = join(tmp, "afuera");
  mkdirSync(join(raiz, "docker", "kuma"), { recursive: true }); mkdirSync(join(raiz, "secretos")); mkdirSync(afuera); mkdirSync(join(raiz, ".git"));
  writeFileSync(join(raiz, "README.md"), "hola\nmundo\n");
  writeFileSync(join(raiz, "docker", "kuma", ".env"), "CLAVE=123");
  writeFileSync(join(raiz, "secretos", "b2.txt"), "llave");
  writeFileSync(join(raiz, ".git", "config"), "url = https://token@github.com");
  writeFileSync(join(raiz, "foto.bin"), Buffer.from([1, 2, 0, 3]));
  writeFileSync(join(raiz, "largo.log"), "x".repeat(MAX_TEXTO + 10));
  writeFileSync(join(afuera, "privado.txt"), "no");
  symlinkSync(join(afuera, "privado.txt"), join(raiz, "atajo.txt"));
  symlinkSync(join(raiz, "secretos"), join(raiz, "sin-nombre-raro"));
  const raices = [raiz];
  const pide = (tipo, ruta) => contestar({ tipo, ruta }, raices);

  assert.deepEqual(pide("raices").respuesta.entradas.map((e) => e.nombre), [raiz]);
  const lista = pide("carpeta", raiz).respuesta.entradas;
  assert.deepEqual(lista.filter((e) => e.tipo === "carpeta").map((e) => e.nombre), [".git", "docker", "secretos", "sin-nombre-raro"]); // carpetas primero
  assert.ok(lista.find((e) => e.nombre === "secretos").protegido && lista.find((e) => e.nombre === ".git").protegido);
  assert.equal(pide("archivo", join(raiz, "README.md")).respuesta.texto, "hola\nmundo\n");
  // Lo secreto, por nombre o escondido detrás de un enlace, no se abre.
  for (const r of [join(raiz, "docker", "kuma", ".env"), join(raiz, "secretos", "b2.txt"), join(raiz, ".git", "config"), join(raiz, "sin-nombre-raro", "b2.txt")])
    assert.match(pide("archivo", r).error, /protegido/, r);
  assert.match(pide("carpeta", join(raiz, "secretos")).error, /protegido/);
  // Fuera de las permitidas: ni con «..» ni con un enlace que apunta afuera.
  assert.match(pide("archivo", join(raiz, "..", "afuera", "privado.txt")).error, /no está entre/);
  assert.match(pide("archivo", join(raiz, "atajo.txt")).error, /no está entre/);
  assert.match(pide("carpeta", "/etc").error, /no está entre/);
  assert.match(pide("archivo", "/no/existe/afuera").error, /no está entre/); // de afuera no se dice si existe
  assert.match(pide("carpeta", "relativa").error, /no válida/);
  assert.match(pide("archivo", join(raiz, "no-existe")).error, /No existe/);
  assert.equal(pide("archivo", join(raiz, "foto.bin")).respuesta.clase, "binario");
  const largo = pide("archivo", join(raiz, "largo.log")).respuesta;
  assert.equal(largo.texto.length, MAX_TEXTO); assert.equal(largo.cortado, true);
  assert.equal(pide("borrar", raiz).error, "Pedido desconocido.");
});

test("permisos, binarios y carpetas permitidas", () => {
  assert.equal(permisos(0o100644), "rw-r--r--");
  assert.equal(permisos(0o40750), "rwxr-x---");
  assert.equal(esBinario(Buffer.from("hola\tmundo\n")), false);
  assert.equal(esBinario(Buffer.from([104, 0, 105])), true);
  assert.deepEqual(leerRaices(" /srv/servidor, relativa ,/srv/datos"), ["/srv/servidor", "/srv/datos"]);
  assert.deepEqual(leerRaices(undefined), ["/srv/servidor", "/srv/datos"]);
});
