// Lo que la web le cambia a tus datos. Todas escriben en la base y el tiempo real redibuja todo solo.
// Así cada vista solo dice QUÉ hacer (completar, posponer...) y nunca cómo se escribe.
// Paso 89: cambiar un nodo y anotar o borrar un registro se ven al instante (escribir con alTiro, base.js).
import { db, escribir, datos, avisar, avisarError, recargar, pedirRecarga, cajasDe, dia, sinHora, rolEn, vaEnTusListas } from "./base.js";
import { parecidosEnLaWeb } from "./revisar-web.js";
import { conHoraISO, sinHoraISO, sumarDias, diasEntre, horaDecimal } from "./fechas.js";

const nodos = () => db.from("nodos");

// Crea un nodo del tipo dado ("evento", "tarea"...) dentro de la carpeta «dentro» (un id; sin ella, suelto) y, si viene,
// con una conexión { relacion, destino_id } (ej. aporta_a un objetivo).
// Al terminar recarga y abre el nodo nuevo en el panel (enfocar: false para no abrirlo, como un post-it).
// Devuelve su id (o nada si falló).
// Con «revisar» (lo que escribe una persona al vuelo), si ya había algo muy parecido una línea ofrece abrirlo.
export async function crear(clave, campos, { dentro, conexion, enfocar = true, revisar = false } = {}) {
  if (dentro && soloLectura(datos.nodo.get(dentro))) return;
  const fila = { ...campos, tipo_id: datos.tipo.get(clave).id, ...(dentro && { padre_id: dentro }) };
  // Antes de guardar: después, lo nuevo se encontraría a sí mismo.
  const [igual] = revisar ? parecidosEnLaWeb(datos, { tipo: clave, titulo: fila.titulo, fecha: fila.fecha, padre_id: fila.padre_id }) : [];
  const { data, error } = await nodos().insert(fila).select("id").single();
  if (error) return avisarError(error.message);
  await conectar(data.id, conexion);
  await recargar(enfocar ? data.id : undefined);
  if (igual) avisarParecido(igual, data.id);
  return data.id;
}
// `nuevo`: lo recién creado. Si quedó su ficha abierta, la línea va dentro; si no, en el aviso de abajo.
export const avisarParecido = (n, nuevo) => import("./ficha.js").then(({ abrirFicha, avisarEnFicha }) => {
  const texto = `Ya tenías algo parecido: «${n.titulo}».`;
  if (!avisarEnFicha(nuevo, texto, n.id)) avisar(texto, { texto: "Abrir", hacer: () => abrirFicha(n.id) });
});
// Conecta un nodo con otro: conexion = { relacion, destino_id }. Sin destino no hace nada. Devuelve si resultó.
// Si esa misma conexión existió y se quitó, vuelve a estar vigente (paso 159; antes daba error de «duplicada»).
export async function conectar(origen_id, conexion) {
  if (!conexion?.destino_id) return false;
  const { error } = await db.from("conexiones").upsert({ origen_id, ...conexion, valido_hasta: null }, { onConflict: "origen_id,relacion,destino_id" });
  if (error) { avisar("La conexión falló: " + error.message); return false; }
  pedirRecarga("escritura", ["conexiones"]);
  return true;
}
// ¿Algo de tipo «clave» puede ir dentro de la carpeta «destino_id»? Lo dice la carpeta: su tipo.contiene (paso 130).
export function cabe(clave, destino_id) {
  const contiene = datos.tipo.get(datos.nodo.get(destino_id)?.tipos.clave)?.contiene;
  return !!contiene && (contiene.includes("*") || contiene.includes(clave));
}
// Paso 105 / 131: mover algo a otra carpeta (destino_id; null = afuera de todo), como en el Explorador.
// Es cambiar su padre_id: la base revisa que quepa (revisar_padre). Se ve movido al tiro.
export const mover = (n, destino_id = null) => escribir(nodos().update({ padre_id: destino_id }).eq("id", n.id),
  () => { const suyo = datos.nodo.get(n.id); if (suyo) suyo.padre_id = destino_id; if (destino_id) datos.padre.set(n.id, destino_id); else datos.padre.delete(n.id); });
// Paso 134: deja «lista» en ese orden: cada una guarda su lugar (nodos.orden), solo las que cambiaron.
export const ordenar = (lista) => lista.forEach((n, i) => n.orden !== i && cambiar(n, { orden: i }));
// ¿Puede n ir dentro de destino_id? Devuelve por qué no (un texto) o nada si puede. Es la misma regla de la base,
// dicha antes de intentarlo para avisar claro: nada va dentro de sí mismo ni de lo suyo, y la carpeta dice qué acepta.
export function porQueNoVa(n, destino_id) {
  if (!destino_id) return;
  const d = datos.nodo.get(destino_id);
  if (!d || destino_id === n.id || cajasDe(destino_id).includes(n.id)) return `«${n.titulo}» no puede ir dentro de sí misma.`;
  if (!datos.tipo.get(d.tipos.clave)?.contiene) return `«${d.titulo}» no es una carpeta: no puede contener cosas.`;
  if (!cabe(n.tipos.clave, destino_id)) return `«${n.titulo}» (${n.tipos.nombre}) no puede ir dentro de «${d.titulo}» (${d.tipos.nombre}).`;
}
// Quitar una conexión: no se borra, se cierra (valido_hasta), así queda la historia. Se deja de ver al tiro.
export const desconectar = (c) => !soloLectura(datos.nodo.get(c.compartido_en)) && escribir(db.from("conexiones").update({ valido_hasta: new Date().toISOString() }).eq("id", c.id),
  () => { datos.conexiones = datos.conexiones.filter((x) => x.id !== c.id); });
export const cambiar = (n, cambios) => !soloLectura(n) && escribir(nodos().update(cambios).eq("id", n.id), () => {
  if (!cambios.archivado) {
    Object.assign(datos.nodo.get(n.id) ?? n, cambios);
    if ("asignado_a" in cambios) datos.nodos = datos.todos.filter(vaEnTusListas); // paso 156: entra o sale de tus listas
    return;
  }
  datos.nodos = datos.nodos.filter((x) => x.id !== n.id); // archivado: deja de verse
  datos.todos = datos.todos.filter((x) => x.id !== n.id);
  datos.nodo.delete(n.id);
  // Lo que tenía adentro queda en la raíz y sus conexiones no se ven, igual que al leer de la base.
  datos.padre.delete(n.id);
  for (const [hijo, p] of datos.padre) if (p === n.id) datos.padre.delete(hijo);
  datos.conexiones = datos.conexiones.filter((c) => c.origen_id !== n.id && c.destino_id !== n.id);
});
// Paso 156: en un proyecto compartido donde eres lector, la base no deja cambiar nada (no da error: no cambia nada).
// Se avisa antes, para que no parezca que se guardó.
function soloLectura(n) {
  if (rolEn(n) !== "lector") return false;
  avisar("En este proyecto eres lector: puedes mirar, pero no cambiar.");
  return true;
}

// Cambia solo algunas propiedades (props) y deja las demás. Un valor null borra esa propiedad.
export function cambiarProps(n, cambios) {
  const props = { ...n.props, ...cambios };
  for (const k in props) if (props[k] === null) delete props[k];
  return cambiar(n, { props });
}

// Una tarea repetitiva no se cierra: su fecha salta a la próxima vez que toca.
const SALTO = { Diaria: 1, Semanal: 7, Mensual: 30 };
export function completar(n) {
  const salto = SALTO[n.props?.repeticion];
  return cambiar(n, salto && n.fecha ? { fecha: new Date(new Date(n.fecha).getTime() + salto * 864e5).toISOString() } : { estado: "Hecho" });
}
// Reservarle una hora a algo: el día d desde la hora h (14.5 = 14:30), por "horas" horas.
export const agendar = (n, d, h, horas = 1) =>
  cambiar(n, { fecha: conHoraISO(d, h), props: { ...n.props, fecha_fin: conHoraISO(d, h + horas) } });
// Mover algo (una tarea o un evento) del día «de» al día «a» (paso 126, al arrastrarlo en el calendario). h es la hora:
//   un número (14.5 = 14:30) lo pone a esa hora y lo que duraba sigue durando lo mismo (si no tenía hora, dura 1 hora);
//   null lo deja para todo el día; sin h conserva la hora que tenía.
// Lo que se repite se mueve entero: su primera vez se corre los mismos días (una clase de los lunes pasa a los martes).
const horaDe = (f) => (sinHora(new Date(f)) ? null : horaDecimal(f));
const correr = (f, dias, h = horaDe(f)) => (h === null ? sinHoraISO : conHoraISO)(sumarDias(dia(f), dias), h);
export function moverA(n, de, a, h) {
  const salto = diasEntre(de, a), fin = n.props?.fecha_fin, props = { ...n.props };
  const fecha = correr(n.fecha, salto, h);
  const conHoras = horaDe(n.fecha) !== null && fin && horaDe(fin) !== null;
  if (typeof h === "number") props.fecha_fin = conHoraISO(dia(fecha), h + (conHoras ? (new Date(fin) - new Date(n.fecha)) / 36e5 : 1));
  else if (h === null && conHoras) delete props.fecha_fin;
  else if (fin) props.fecha_fin = correr(fin, salto);
  return cambiar(n, { fecha, props });
}
export const reabrir = (n) => cambiar(n, { estado: "Por hacer" });
// Archivar no borra: deja de verse y se puede recuperar. Siempre sale «Deshacer» un rato.
export function archivarConDeshacer(cosas) {
  const sel = cosas.filter((n) => rolEn(n) !== "lector");
  if (!sel.length) return cosas.length && soloLectura(cosas[0]);
  for (const n of sel) cambiar(n, { archivado: true });
  avisar(sel.length > 1 ? `${sel.length} cosas archivadas` : `«${sel[0].titulo}» archivado`,
    { texto: "Deshacer", hacer: () => sel.forEach((n) => cambiar(n, { archivado: false })) });
}

// Anotar un registro (fila = { clase, nodo_id, fecha?, ... }) o borrarlo, al instante.
// El id se inventa aquí (como lo haría la base) para poder borrarlo aunque la base todavía no conteste.
export function anotar(fila) {
  const r = { id: crypto.randomUUID(), fecha: new Date().toISOString(), ...fila };
  return escribir(db.from("registros").insert(r), () =>
    datos.registros.splice(datos.registros.findLastIndex((x) => x.fecha <= r.fecha) + 1, 0, r)); // en su lugar: van del más viejo al más nuevo
}
export const borrarRegistro = (r) =>
  escribir(db.from("registros").delete().eq("id", r.id), () => (datos.registros = datos.registros.filter((x) => x.id !== r.id)));

// Anotar que algo pasó hoy (un hábito cumplido, una planta regada), o borrar esa anotación si ya estaba.
// fecha (opcional, paso 90): ej. { fecha: sinHoraISO("2026-11-08") } lo anota en otro día; sin nada, ahora.
export const alternarRegistro = (clase, nodo, deHoy, fecha) => deHoy ? borrarRegistro(deHoy) : anotar({ clase, nodo_id: nodo.id, ...fecha });
