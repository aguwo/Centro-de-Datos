// Paso 317: las imágenes y las letras de un bloque programado: qué se acepta. Sin DOM ni Supabase: lo usan igual la web y el
// servidor MCP (supabase/functions/mcp/archivos-bloque.js es una copia idéntica; tests/archivos-bloque.test.mjs lo revisa).
// La base revisa lo mismo menos las medidas (SQL 0052). El tipo sale del contenido, nunca de lo que diga quien lo sube.

export const NOMBRE_ARCHIVO = /^[a-z0-9][a-z0-9-]{1,39}$/;
export const TOPES_ARCHIVO = { bytes: 1_000_000, porBloque: 12, bytesPorBloque: 5_000_000, lado: 2560, pixeles: 4_200_000 };
const ascii = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));

/**
 * @param {Uint8Array} b
 * @returns {{ ok: true, tipo: string, ancho?: number, alto?: number } | { ok: false, error: string }}
 */
export function revisarArchivo(b) {
  const no = (error) => ({ ok: false, error });
  if (!b?.length) return no("El archivo está vacío.");
  if (b.length > TOPES_ARCHIVO.bytes) return no("El archivo pesa más de 1 MB.");
  if (ascii(b, 0, 4) === "wOF2") return { ok: true, tipo: "font/woff2" };
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let tipo, m;
  try {
    if (ascii(b, 0, 8) === "\x89PNG\r\n\x1a\n") {
      tipo = "image/png"; m = [v.getUint32(16), v.getUint32(20)];
      for (let i = 8; i + 8 <= b.length; i += 12 + v.getUint32(i)) if (ascii(b, i + 4, 4) === "acTL") return no(QUIETA);
    } else if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") {
      tipo = "image/webp";
      const que = ascii(b, 12, 4), u24 = (i) => v.getUint16(i, true) + (b[i + 2] << 16);
      if (que === "VP8X") { if (b[20] & 2) return no(QUIETA); m = [u24(24) + 1, u24(27) + 1]; }
      else if (que === "VP8L") { const x = v.getUint32(21, true); m = [(x & 0x3fff) + 1, ((x >>> 14) & 0x3fff) + 1]; }
      else if (que === "VP8 ") m = [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    } else if (b[0] === 0xff && b[1] === 0xd8) {
      tipo = "image/jpeg";
      for (let i = 2; !m && i + 9 < b.length;) {
        if (b[i] !== 0xff) break;
        const c = b[i + 1];
        if (c === 0xff) { i++; continue; }
        if (c >= 0xc0 && c <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(c)) m = [v.getUint16(i + 7), v.getUint16(i + 5)];
        i += 2 + v.getUint16(i + 2);
      }
    }
  } catch { m = null; }
  if (!tipo) return no("Sirven imágenes PNG, JPG o WebP y letras WOFF2.");
  if (!m || !m[0] || !m[1]) return no("La imagen no se puede leer.");
  // Lo que cuesta es lo que ocupa abierta: una imagen de pocos KB puede medir miles de píxeles.
  if (Math.max(...m) > TOPES_ARCHIVO.lado || m[0] * m[1] > TOPES_ARCHIVO.pixeles) return no(`La imagen mide ${m[0]} × ${m[1]}: hasta ${TOPES_ARCHIVO.lado} px por lado y 4 megapíxeles.`);
  return { ok: true, tipo, ancho: m[0], alto: m[1] };
}
const QUIETA = "La imagen no puede traer movimiento: las animaciones van en el código, así se pueden pausar.";
