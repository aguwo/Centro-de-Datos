// Paso 284 (C3): ¿esto parece una clave? Es la misma regla que docs/js/claves.js (la de la web); tests/claves.test.mjs
// revisa que las dos digan lo mismo. El agente MCP la usa para NO guardar un valor de clave que alguien le dicte:
// el valor de una clave nunca entra al Centro (lo leen todas las IA, queda en el historial y en los respaldos).

export const TAPADO = "[clave quitada]";

// Formas conocidas: se reconocen solas.
const FORMAS: [string, RegExp, number?][] = [
  ["llave privada", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
  ["Anthropic u OpenAI", /\bsk-[A-Za-z0-9_-]{16,}/g],
  ["Stripe", /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/g],
  ["Supabase", /\b(?:sb_secret|sb_publishable|sbp)_[A-Za-z0-9_-]{10,}/g],
  ["GitHub", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/g],
  ["GitHub", /\bgithub_pat_[A-Za-z0-9_]{20,}/g],
  ["Slack", /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ["AWS", /\bAKIA[0-9A-Z]{16}\b/g],
  ["Google", /\bAIza[0-9A-Za-z_-]{35}/g],
  ["token JWT", /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
  ["Bearer", /\b(?:Bearer|Basic)\s+((?=[A-Za-z0-9._~+/=-]*\d)[A-Za-z0-9._~+/=-]{8,})/g, 1],
  ["clave dentro de una dirección", /:\/\/[^/\s:@]+:([^@\s/]+)@/g, 1],
];

// Con etiqueta: «clave: valor», «password = "valor"», «"token": "valor"». Solo cuenta si la primera palabra del valor PARECE una clave:
// una sola palabra de 8 o más letras y números mezclados (o con símbolos). «contraseña: la guardo en Bitwarden» no.
const ETIQUETADA = /\b(?:clave|contraseña|contrasena|password|passwd|pwd|token|secret|secreto|api[ _-]?key|apikey)\b["']?[ \t]*[:=][ \t]*("[^"\r\n]*"|'[^'\r\n]*'|`[^`\r\n]*`|\S+)/gi;
export function pareceClave(v: string): boolean {
  const t = v.trim().replace(/^["'`]|["'`]$/g, "").trim().replace(/[.,;:)\]]+$/, "");
  if (t.length < 8 || /\s/.test(t) || /^(https?:\/\/|\/|~|\$|<|\[)/.test(t)) return false; // texto, dirección, ruta o marcador
  if (/^\d{4}-\d{2}-\d{2}/.test(t) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t) || /^(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64})$/i.test(t)) return false; // fecha, UUID o hash (md5, sha1, sha256)
  const [min, may, dig, sim] = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].map((r) => r.test(t));
  // Forma de secreto: mayúscula, minúscula y número juntos; o larga y con tres clases. «github-token», «v0.13.42» o «id_cliente» son nombres, no claves.
  return (min && may && dig) || (t.length >= 12 && /^[A-Za-z0-9]+$/.test(t) && dig && (min || may)) || (t.length >= 16 && dig && [min, may, dig, sim].filter(Boolean).length >= 3);
}

/** Lo que parece clave dentro de un texto: [{ desde, hasta, forma }] ordenado, sin traslapes. Solo marca el valor. */
export type Hallazgo = { desde: number; hasta: number; forma: string };
export function buscarClaves(texto: unknown): Hallazgo[] {
  if (typeof texto !== "string" || !texto) return [];
  const hallado: Hallazgo[] = [];
  for (const [forma, re, grupo] of FORMAS) {
    for (const m of texto.matchAll(re)) {
      const valor = grupo ? m[grupo] : m[0];
      const desde = (m.index ?? 0) + (grupo ? m[0].indexOf(valor, m[0].length - valor.length - 1) : 0);
      hallado.push({ desde, hasta: desde + valor.length, forma });
    }
  }
  for (const m of texto.matchAll(ETIQUETADA)) {
    if (!pareceClave(m[1])) continue;
    const hasta = (m.index ?? 0) + m[0].length, desde = hasta - m[1].length;
    hallado.push({ desde, hasta, forma: "valor de una clave" });
  }
  hallado.sort((a, b) => a.desde - b.desde || b.hasta - a.hasta);
  const salida: Hallazgo[] = [];
  for (const h of hallado) { // los traslapados (la forma conocida dentro de una etiquetada) se juntan en uno
    const ult = salida[salida.length - 1];
    if (ult && h.desde < ult.hasta) ult.hasta = Math.max(ult.hasta, h.hasta);
    else salida.push({ ...h });
  }
  return salida;
}

export const tieneClave = (texto: unknown) => buscarClaves(texto).length > 0;

/** El mismo texto con cada clave cambiada por «[clave quitada]». */
export function quitarClaves(texto: string): string {
  let t = texto;
  for (const { desde, hasta } of buscarClaves(texto).reverse()) t = t.slice(0, desde) + TAPADO + t.slice(hasta);
  return t;
}
