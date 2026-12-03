// Paso 137: el panel del servidor (lo que no necesita el sistema de verdad ni internet).
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerStat, usoCpu, leerMeminfo, leerRed, velocidad, leerSistema, elegirTemperatura, leerServicios,
  leerServiciosDeTexto, leerContenedores, leerTailscale, leerActualizaciones, leerProcesos } from "../estado-servidor/medir.mjs";
import { promedio, paraGrafico } from "../estado-servidor/enviar.mjs";

test("el uso de CPU sale de dos lecturas de /proc/stat", () => {
  const a = leerStat("cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 2 3 4\n");
  const b = leerStat("cpu  200 0 200 1300 200 0 0 0 0 0\n");
  assert.deepEqual(a, { total: 1000, libre: 800 });
  assert.equal(usoCpu(a, b), 22.2); // 900 más de tiempo, 700 de ellos sin hacer nada
  assert.equal(usoCpu(null, b), null); // la primera vuelta no hay con qué comparar
});

test("la memoria usada es la total menos la disponible (el caché no cuenta)", () => {
  const m = leerMeminfo("MemTotal:  8000 kB\nMemFree:  1000 kB\nMemAvailable:  6000 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n");
  assert.deepEqual(m.ram, { usada: 2000 * 1024, total: 8000 * 1024 });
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
  const t = leerTailscale(JSON.stringify({ BackendState: "Running", Self: { TailscaleIPs: ["100.67.69.54", "fd7a::1"] },
    Peer: { a: { HostName: "pc", Online: false, OS: "windows" }, b: { HostName: "iphone", Online: true, OS: "iOS" } } }));
  assert.equal(t.ip, "100.67.69.54");
  assert.deepEqual(t.pares.map((p) => p.nombre), ["iphone", "pc"]); // los conectados primero
  const p = leerProcesos("COMMAND         %CPU %MEM\nnode            12.5  3.1\nps               1.0  0.0\nnpm exec @playw  0.4  0.8\n");
  assert.deepEqual(p, [{ nombre: "node", cpu: 12.5, ram: 3.1 }, { nombre: "npm exec @playw", cpu: 0.4, ram: 0.8 }]);
});

test("la muestra de cada minuto promedia lo medido, sin contar lo que faltó", () => {
  const d = { cpu: 10, ram: { usada: 1, total: 4 }, temp: null, red: { baja: 100, sube: 20 } };
  assert.deepEqual(paraGrafico(d), { cpu: 10, ram: 25, temp: null, baja: 100, sube: 20 });
  assert.deepEqual(promedio([paraGrafico(d), { ...paraGrafico(d), cpu: 20, temp: 50 }]), { cpu: 15, ram: 25, temp: 50, baja: 100, sube: 20 });
});
