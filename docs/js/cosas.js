// De quién es cada cosa que falta en un paso (paso 362, pedido de Agustín, 25-dic: «marcar como hecha» solo cuando lo tengo
// que hacer yo). Funciones puras, con pruebas (tests/cosas.test.mjs). El cerebro (avance.mjs) separa y clasifica igual.
import { clave } from "./plan-datos.js";

// ---------- Lo que se hace a mano: el comando para copiar ----------
// Lista cerrada: el comando sale de esta tabla, nunca del texto de una nota o de un informe. Lo que no calza entero queda
// sin comando (solo se puede marcar hecho).
const SERVICIOS = "martita|martita-voz|martita-oido|estado-servidor|archivos";
const COMANDOS = [
  [new RegExp(`^reiniciar (?:el servicio )?(${SERVICIOS})(?:\\.service)?$`), (m) => `sudo systemctl restart ${m[1]}.service`],
  [/^(?:correr|instalar con) (?:\/srv\/servidor\/)?sistema\/(encargos|archivos|unir-pr)\/instalar\.sh(?: sin encargos en curso)?$/, (m) => `cd /srv/servidor && sistema/${m[1]}/instalar.sh`],
  [/^(?:hacer )?(?:un )?git pull(?: (?:en|de) (?:~\/)?centro-de-datos)?$/, () => "git -C ~/centro-de-datos pull"],
];
export function comandoDe(cosa) {
  const t = String(cosa ?? "").replace(/[`«»]/g, "").replace(/\s+/g, " ").trim().replace(/\.$/, "").toLowerCase();
  for (const [re, arma] of COMANDOS) { const m = re.exec(t); if (m) return arma(m); }
  return null;
}
export const comandosDe = (cosas) => [...new Set((cosas ?? []).map(comandoDe).filter(Boolean))];

// Los servicios que hay que reiniciar, de la misma tabla cerrada.
const REINICIO = /^sudo systemctl restart (.+)\.service$/;
export const serviciosDe = (comandos) => comandos.flatMap((c) => REINICIO.exec(c)?.[1] ?? []);
export const reiniciosDe = (cosas) => serviciosDe(comandosDe(cosas));

// ¿Ya partieron de nuevo todos, después de «desde» (cuando se pidió)? La hora, del último; si falta alguno o no se sabe, null.
export function reiniciadoEn(servicios, desde, arranques) {
  if (!servicios.length || !(desde > 0) || !servicios.every((s) => arranques?.[s] > desde)) return null;
  return Math.max(...servicios.map((s) => arranques[s]));
}

// Desde cuándo cuenta un reinicio: lo que se une después del encargo todavía no lo tiene un servicio que partió antes. El panel
// (estado-servidor) corre desde el repo de la web: con un PR suyo sin unir, ningún reinicio vale.
export function pedidoEn(servicios, hasta, prs = []) {
  if (servicios.includes("estado-servidor") && prs.some((p) => p?.estado !== "unido")) return NaN;
  return Math.max(hasta, ...prs.map((p) => p?.unidoEn ?? 0));
}

// «falta a, b y unir…» → cosas sueltas. Las comas dentro de paréntesis o de «» son parte de la cosa.
const SEPARA = /^(?:\s*[;,]\s*(?:y\s+)?|\s+y\s+(?=(?:unir|aplicar|publicar|reiniciar|correr|probar|confirmar|instalar)\b))/;
export function partirCosas(texto) {
  const t = String(texto ?? ""), van = [];
  let hondo = 0, desde = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "(" || t[i] === "«") hondo++;
    else if (t[i] === ")" || t[i] === "»") hondo = Math.max(0, hondo - 1);
    else if (!hondo) {
      const m = SEPARA.exec(t.slice(i));
      if (m) { van.push(t.slice(desde, i)); i += m[0].length - 1; desde = i + 1; }
    }
  }
  van.push(t.slice(desde));
  return van.map((x) => x.replace(/\.$/, "").trim()).filter(Boolean);
}

// "el": solo la puede hacer Agustín (ahí va «Marcar como hecho»). "reinicio": se le pide a Martita con un botón.
// "trabajo": todo lo demás; lo que no se entiende nunca se le pide que lo marque.
const DE_EL = /\bagustin\b|^que tu\b|^(que confirmes|confirmar|que (actives|pruebes|decidas|elijas|revises|apruebes|confirmes|hagas|crees|unas)|probar|probarlo|activar|decidir|elegir|aprobar|comprar|pagar)\b/;
const SE_COMPRUEBA = /\b(prs?|sql|base de datos|conector|mcp|cerebro|servicio|reiniciado|nota|decision|tarea)\b/;
const A_MANO = /^(correr .*instalar[. ]sh|instalar|(hacer )?(un )?git pull)\b/;
export function claseDeCosa(cosa, hito = false) {
  const k = clave(cosa);
  // «cerebro instalado» lo comprueba el cerebro: con reiniciar Martita basta.
  if (hito && /^instalar el cambio del cerebro$/.test(k)) return "reinicio";
  if (/^(reiniciar|reinicia)\b/.test(k)) return reiniciosDe([cosa]).length ? "reinicio" : "el";
  // «comprobar …» que no nombra nada que el cerebro sepa mirar no lo cierra nadie más.
  if (/^comprobar\b/.test(k) && !SE_COMPRUEBA.test(k)) return "el";
  return DE_EL.test(k) || A_MANO.test(k) ? "el" : "trabajo";
}
// ¿Es trabajo que puede hacer un encargo nuevo? No lo que se espera (un PR, la base de datos, que se publique).
const SE_ESPERA = /^(unir|aplicar|publicar|comprobar|esperar)\b/;
export const esSeguible = (cosa, hito = false) => claseDeCosa(cosa, hito) === "trabajo" && !SE_ESPERA.test(clave(cosa));
