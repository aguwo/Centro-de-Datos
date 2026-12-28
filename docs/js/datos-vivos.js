// Traer solo lo que cambió, y saber qué hay que redibujar por eso. Sin base ni pantalla (tests/datos-vivos.test.mjs):
// base.js lee y avisa, widgets.js y main.js preguntan aquí.

// ---------- Juntar lo que llega con lo que ya está ----------
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
// Lo que la base llena sola y casi ninguna pantalla muestra; con «contenido», es lo que cambia al editar una nota.
const CALLADOS = new Set(["contenido", "actualizado_en", "editado_por", "editado_quien", "ediciones", "creado_quien", "creado_canal"]);
const NO_CUENTA = new Set(["abierto_en"]); // abrir algo no es cambiarlo

/** Junta filas de una tabla. filas: las que llegaron; quitar: ids que ya no están; completa: filas son todas las que hay.
 *  Las que siguen conservan su mismo objeto (lo que no se redibuja lo tiene en la mano: así nunca guarda encima algo viejo).
 *  Devuelve { filas, cambios: [{ id, fila, campos }] }; campos es null si apareció o se fue. Sin cambios, las mismas filas. */
export function juntarFilas(antes, { filas = [], quitar = [], completa = false }) {
  const porId = new Map(antes.map((f) => [f.id, f])), cambios = [], nuevas = [];
  const van = new Set();
  for (const f of filas) {
    if (van.has(f.id)) continue; // dos páginas pueden traer la misma si algo se movió en medio
    van.add(f.id);
    const x = porId.get(f.id);
    if (!x) { nuevas.push(f); cambios.push({ id: f.id, fila: f, campos: null }); continue; }
    const campos = [];
    for (const k of new Set([...Object.keys(f), ...(completa ? Object.keys(x) : [])])) {
      if (igual(x[k], f[k])) continue;
      if (k === "tipos") campos.push(`tipo:${x.tipos?.clave}`); // también importa lo que era antes
      campos.push(k);
      if (k in f) x[k] = f[k]; else delete x[k];
    }
    if (campos.length) cambios.push({ id: x.id, fila: x, campos });
  }
  const fuera = new Set(completa ? antes.filter((f) => !van.has(f.id)).map((f) => f.id) : quitar.filter((id) => porId.has(id) && !van.has(id)));
  for (const id of fuera) cambios.push({ id, fila: porId.get(id), campos: null });
  if (!nuevas.length && !fuera.size) return { filas: antes, cambios };
  return { filas: [...(fuera.size ? antes.filter((f) => !fuera.has(f.id)) : antes), ...nuevas], cambios };
}

/** Qué ids hay que volver a leer, comparando un índice liviano con lo que hay. */
export function comparar(antes, indice) {
  const hay = new Map(antes.map((f) => [f.id, f])), estan = new Set(indice.map((f) => f.id));
  return {
    leer: indice.filter((f) => { const x = hay.get(f.id); return !x || Object.keys(f).some((k) => !igual(x[k] ?? null, f[k] ?? null)); }).map((f) => f.id),
    quitar: antes.filter((f) => !estan.has(f.id)).map((f) => f.id),
  };
}

/** Lee una tabla entera aunque pase el tope de la base (mil filas por consulta). pagina(desde, hasta) → { data, error }. */
export async function porPaginas(pagina, { tope = 1000, juntas = 1 } = {}) {
  const todas = [];
  for (let n = 0; ; n += juntas) {
    const van = await Promise.all(Array.from({ length: juntas }, (_, i) => pagina((n + i) * tope, (n + i + 1) * tope - 1)));
    const mala = van.find((r) => r.error);
    if (mala) return mala;
    for (const { data } of van) todas.push(...data);
    if (van.at(-1).data.length < tope) return { data: todas, error: null };
  }
}

/** A qué le escribe una consulta de Supabase: { tabla, ids }. Sin saberlo (una función, varias cosas), null. */
export function destinoDe(consulta) {
  const u = consulta?.url, tabla = u?.pathname?.split("/rest/v1/")[1];
  if (!tabla || tabla.includes("/")) return null;
  const f = u.searchParams.get("id") ?? "", cuerpo = consulta.body;
  const ids = f.startsWith("eq.") ? [f.slice(3)] : f.startsWith("in.(") ? f.slice(4, -1).replaceAll('"', "").split(",") : typeof cuerpo?.id === "string" ? [cuerpo.id] : [];
  return { tabla, ids, soloTexto: tabla === "nodos" && !!cuerpo && Object.keys(cuerpo).length > 0 && Object.keys(cuerpo).every((k) => k === "contenido") };
}

// ---------- Qué cambió ----------
/** porTabla: { nodos: cambios, registros: cambios... }. null si no cambió nada que se vea.
 *  { tablas, tipos, ids, soloTexto }: tipos y ids son de los nodos; soloTexto, que de ellos cambió solo lo escrito adentro. */
export function resumirCambios(porTabla) {
  const r = { tablas: new Set(), tipos: new Set(), ids: new Set(), soloTexto: false };
  let callado = true;
  for (const [tabla, cambios] of Object.entries(porTabla)) {
    for (const { id, fila, campos } of cambios) {
      if (campos?.every((k) => NO_CUENTA.has(k))) continue;
      r.tablas.add(tabla);
      if (tabla !== "nodos") continue;
      r.ids.add(id);
      r.tipos.add(fila.tipos?.clave);
      for (const k of campos ?? []) if (k.startsWith("tipo:")) r.tipos.add(k.slice(5));
      if (!campos?.every((k) => CALLADOS.has(k) || NO_CUENTA.has(k))) callado = false;
    }
  }
  r.soloTexto = r.tablas.has("nodos") && callado;
  return r.tablas.size ? r : null;
}

// ---------- A quién le toca redibujarse ----------
// Solo se salta lo que se sabe que no usa eso; una ventana que no está aquí se redibuja siempre.
const LISTA = (...x) => x.join(" ").split(" ");
const SALUD = LISTA("semana-entreno constancia-entreno rutina peso habitos-hoy cada-habito por-dia despensa calorias-dia equilibrio comidas-dia semana-comida",
  "dieta-hoy entreno-hoy habitos-rapidos medidor-peso anillos-salud macros-hoy");
const FINANZAS = LISTA("semana-gasto movimientos por-categoria semanas-gasto entra-sale cuentas apartar objetivo-ahorro historial-ahorro suscripciones detectadas",
  "finanzas-semana en-que-gastas proximo-cobro meta-ahorro");
const PLATA = new Set(["cuenta", "categoria", "suscripcion", "objetivo"]), CUERPO = new Set(["habito", "rutina", "ejercicio", "alimento", "receta", "objetivo"]);
const DE_TIPOS = new Map([...SALUD.map((w) => [w, CUERPO]), ...FINANZAS.map((w) => [w, PLATA]), ["plantas", new Set(["planta"])]]);
const SIN_TEXTO = new Set([...DE_TIPOS.keys(), ...LISTA("tareas-de-hoy el-tiempo tu-dia plan-de-hoy tareas proyectos lo-importante dias")]);
const SIN_REGISTROS = new Set(LISTA("tareas proyectos galeria caja tablero"));
// Su nombre, su color y su lugar salen por todas partes (dentro de qué está cada cosa).
const CONTENEDORES = new Set(["area", "proyecto", "topico", "ramo"]);

/** ¿Hay que redibujar esta ventana? Sin cambios (null o undefined) es «no se sabe»: sí. */
export function leToca(ventana, cambios) {
  if (!cambios) return true;
  if (/^(servidor|flujo)-/.test(ventana)) return false; // no usan tus datos: se redibujan solas con los suyos
  for (const t of cambios.tablas) if (t !== "nodos" && t !== "registros") return true;
  if (cambios.tablas.has("registros") && !SIN_REGISTROS.has(ventana)) return true;
  if (!cambios.tablas.has("nodos")) return false;
  if (cambios.soloTexto) return !SIN_TEXTO.has(ventana);
  const suyos = DE_TIPOS.get(ventana);
  if (!suyos) return true;
  for (const t of cambios.tipos) if (!t || CONTENEDORES.has(t) || suyos.has(t)) return true;
  return false;
}
