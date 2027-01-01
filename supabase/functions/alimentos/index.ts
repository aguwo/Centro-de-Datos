// Edge Function "alimentos" (paso 72): busca alimentos con sus macros en Open Food Facts, la base libre de
// alimentos y productos (https://world.openfoodfacts.org). La web no le puede preguntar directo (Open Food Facts
// no deja que otras páginas lo llamen desde el navegador), así que pregunta aquí y esta función le pregunta a ella.
//   entra   { q: "arroz" }
//   sale    [{ codigo, nombre, marca, kcal_100g, prot_100g, carb_100g, grasa_100g, porcion_g, nutrientes }, ...]
//           nutrientes: { azucares_100g: 4.6, sodio_mg_100g: 48, ... }, solo los que trae el producto (las claves del SQL 0063)
// Primero los productos que se venden en Chile; si son pocos, se completan con los del resto del mundo.
// Solo vuelven los que traen calorías y macros que cuadran entre sí (4 kcal por gramo de proteína y de carbohidrato,
// 9 por gramo de grasa): los datos los suben personas y algunos vienen mal. Pide sesión (la llama la web con la tuya).
const BUSCAR = "https://search.openfoodfacts.org/search";
const CAMPOS = "code,product_name,product_name_es,brands,nutriments,serving_quantity";
const CUANTOS = 8;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };

const redondo = (x: unknown) => (typeof x === "number" && isFinite(x) ? Math.round(x * 10) / 10 : null);
// Paso 257: su buscador manda la marca como etiqueta de su catálogo, con el idioma adelante («xx:Lider», «en:Nestlé»).
export const marcaDe = (brands: unknown) => String([brands ?? []].flat()[0] ?? "").replace(/^[a-z]{2,3}:/, "").trim() || null;
// Lo demás que trae por 100 g: [su nombre allá, nuestra clave, por cuánto, el que lo contiene]. Allá todo viene en gramos,
// también el sodio y las vitaminas; aquí la clave dice la unidad (_mg_, _ug_).
const NUTRIENTES: [string, string, number, string?][] = [
  ["sugars", "azucares_100g", 1, "carbohydrates"], ["added-sugars", "azucares_anadidos_100g", 1, "carbohydrates"], ["fiber", "fibra_100g", 1],
  ["saturated-fat", "grasa_saturada_100g", 1, "fat"], ["trans-fat", "grasa_trans_100g", 1, "fat"], ["salt", "sal_100g", 1],
  ["sodium", "sodio_mg_100g", 1e3], ["cholesterol", "colesterol_mg_100g", 1e3], ["potassium", "potasio_mg_100g", 1e3],
  ["calcium", "calcio_mg_100g", 1e3], ["iron", "hierro_mg_100g", 1e3], ["magnesium", "magnesio_mg_100g", 1e3],
  ["vitamin-c", "vitamina_c_mg_100g", 1e3], ["vitamin-d", "vitamina_d_ug_100g", 1e6], ["vitamin-b12", "vitamina_b12_ug_100g", 1e6],
];
// Un dato que no viene no se manda (no es cero), y uno imposible tampoco: negativo, más de 100 g en 100 g o más que su total.
export function nutrientesDe(n: any) {
  const sale: Record<string, number> = {};
  for (const [alla, clave, por, total] of NUTRIENTES) {
    const g = n[alla + "_100g"], tope = total && typeof n[total + "_100g"] === "number" ? n[total + "_100g"] + 0.5 : 100;
    if (typeof g === "number" && isFinite(g) && g >= 0 && g <= Math.min(100, tope)) sale[clave] = Number((g * por).toPrecision(4));
  }
  return sale;
}
export function limpio(p: any) {
  const n = p.nutriments ?? {};
  return {
    codigo: p.code, nombre: (p.product_name_es || p.product_name || "").trim(), marca: marcaDe(p.brands),
    kcal_100g: redondo(n["energy-kcal_100g"]), prot_100g: redondo(n.proteins_100g), carb_100g: redondo(n.carbohydrates_100g),
    grasa_100g: redondo(n.fat_100g), porcion_g: redondo(Number(p.serving_quantity)) || null,
    nutrientes: nutrientesDe(n),
  };
}
function cuadra(x: any) {
  if ([x.kcal_100g, x.prot_100g, x.carb_100g, x.grasa_100g].some((v) => v === null)) return false;
  const calculadas = 4 * x.prot_100g + 4 * x.carb_100g + 9 * x.grasa_100g;
  return Math.abs(x.kcal_100g - calculadas) <= Math.max(15, x.kcal_100g * 0.2);
}
async function buscar(q: string) {
  const r = await fetch(`${BUSCAR}?${new URLSearchParams({ q, langs: "es", page_size: "24", fields: CAMPOS })}`);
  if (!r.ok) throw new Error(`Open Food Facts respondió ${r.status}`);
  return ((await r.json()).hits ?? []).map(limpio).filter((x: any) => x.nombre && cuadra(x));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const q = String((await req.json()).q ?? "").trim().slice(0, 80).replace(/["\\:]/g, " ");
    if (q.length < 2) return Response.json([], { headers: CORS });
    // Paso 253: su buscador dejó de conocer «countries_tags» y toda la búsqueda fallaba. Si vuelve a cambiar el
    // nombre del campo, se busca igual en todo el mundo en vez de no traer nada.
    const chile = await buscar(`${q} countries:"en:chile"`).catch(() => []);
    const todos = chile.length >= CUANTOS ? chile : [...chile, ...(await buscar(q)).filter((x: any) => !chile.some((c: any) => c.codigo === x.codigo))];
    return Response.json(todos.slice(0, CUANTOS), { headers: CORS });
  } catch (e) {
    return Response.json({ error: String((e as Error).message ?? e) }, { status: 502, headers: CORS });
  }
});
