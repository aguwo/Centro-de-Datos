// Pruebas del servidor MCP con un repositorio falso en memoria.
// Ejecutar: node --test tests/servidor.test.ts   (Node 22.18 o superior)
import { test } from "node:test";
import assert from "node:assert/strict";
import { crearRepositorio } from "../supabase/functions/mcp/repositorio.ts";
import { crearPedirArchivos, SinServidor } from "../supabase/functions/mcp/archivos.ts";
import { aplicarReemplazos, extractoDe, atenderPost, completarIds, dibujarArbol, inicioDelDia, limpiarConversacion, resumirRegistros, revisarProps, type EntradaHistorial, type FiltroHistorial, type Nodo, type Registro, type Repositorio } from "../supabase/functions/mcp/servidor.ts";

type Falso = Repositorio & {
  nodos: Nodo[]; conexiones: string[]; anotados: Registro[];
  entradas: EntradaHistorial[]; abiertos: string[]; pedidosHistorial: FiltroHistorial[]; conversaciones: (string | null)[];
};
const guardados: any[] = [];
const puestos: string[][] = [];
function repoFalso(conversacion: string | null = null, comun?: Falso): Falso {
  const nodos: Nodo[] = comun?.nodos ?? [];
  const conexiones: string[] = comun?.conexiones ?? [];
  const anotados: Registro[] = comun?.anotados ?? [];
  const entradas: EntradaHistorial[] = comun?.entradas ?? [];
  const abiertos: string[] = comun?.abiertos ?? [];
  const pedidosHistorial: FiltroHistorial[] = comun?.pedidosHistorial ?? [];
  const conversaciones: (string | null)[] = comun?.conversaciones ?? [];
  const yo: Falso = {
    nodos,
    conexiones,
    anotados,
    entradas,
    abiertos,
    pedidosHistorial,
    conversaciones,
    // Paso 280: cada repo «con conversación» comparte los datos; anota con qué conversación se escribió.
    conConversacion: (c: string) => repoFalso(c, yo),
    async historial(f) {
      pedidosHistorial.push(f);
      return entradas.filter((e) => (!f.nodo || e.nodo_id === f.nodo || e.otro_id === f.nodo)
        && (!f.desde || e.cuando >= f.desde) && (!f.hasta || e.cuando < f.hasta)).slice(0, f.limite);
    },
    // Paso 306: los bloques se prueban en tests/manifiesto.test.mjs y de punta a punta en tests/caja/web.mjs.
    async bloques() { return []; },
    async versionDeBloque() { return null; },
    async guardarBloque(b) { guardados.push(b); return { id: "b", version: 1, encendido: true, internet: false, escribir: false }; },
    async archivarBloque() {},
    async archivosDeBloque() { return [{ nombre: "foto", tipo: "image/png", peso: 9 }]; },
    async guardarArchivoDeBloque(id, nombre) { guardados.push({ bloque: id, nombre }); },
    async ponerEnPaginaFija(bloque, pagina) { if (pagina === "historial") throw new Error("se cayó"); puestos.push([bloque, pagina]); },
    async esPagina(id) { return id === "pag"; },
    async resumenes(ids) {
      return new Map(nodos.filter((n: any) => ids.includes(n.id) && n.resumen).map((n: any) =>
        [n.id, { resumen: n.resumen, quien: "sesion:mar", en: "2026-12-30T15:00:00Z", viejo: !!n.viejo }]));
    },
    async leerNodos(ids) {
      return nodos.filter((n) => ids.includes(n.id));
    },
    async nombresQuien() {
      return new Map([["sesion:mar", "Martita"]]);
    },
    async rutas(ids) {
      return new Map(nodos.filter((n) => ids.includes(n.id) && n.ruta).map((n) => [n.id, n.ruta!]));
    },
    async nodosConArchivados(ids) {
      return nodos.filter((n) => ids.includes(n.id));
    },
    async marcarAbierto(id) {
      if (id === "falla") throw new Error("sin permiso");
      abiertos.push(id);
    },
    async anotarRegistro(r) {
      anotados.push(r);
      return { ...r, id: "r1" };
    },
    async registros({ clase }) {
      return anotados.filter((r) => !clase || r.clase === clase);
    },
    async editarRegistro(id, cambios) {
      return { id, clase: "gasto", ...cambios };
    },
    async borrarRegistro() {
      return true;
    },
    async borrarNodo(id) {
      const i = nodos.findIndex((n) => n.id === id && n.archivado);
      if (i < 0) return false;
      nodos.splice(i, 1);
      return true;
    },
    async desconectar(o, r, d) {
      const antes = conexiones.length;
      conexiones.splice(0, conexiones.length, ...conexiones.filter((c) => !c.startsWith(`${o}-${r}->${d ?? ""}`)));
      return antes - conexiones.length;
    },
    async guardarTipo(t) {
      return t;
    },
    async listarTipos() {
      return [{
        clave: "tarea", nombre: "Tarea", modulo: "Productividad", conexiones: [],
        propiedades: [
          { clave: "estado", nombre: "Estado", tipo: "estado" },
          { clave: "repeticion", nombre: "Repetición", tipo: "seleccion", opciones: ["Ninguna", "Semanal"] },
          { clave: "minutos", nombre: "Minutos", tipo: "numero" },
        ],
      }];
    },
    async idsConRuta(ruta) {
      const fin = ruta.toLowerCase();
      return nodos.filter((n) => n.ruta && (n.ruta.toLowerCase() === fin || n.ruta.toLowerCase().endsWith(" / " + fin)))
        .map((n) => ({ id: n.id, ruta: n.ruta! }));
    },
    async idsQueEmpiezanCon(prefijo) {
      return nodos.map((n) => n.id).filter((id) => id.startsWith(prefijo)).slice(0, 2);
    },
    async tipoDeNodo(id) {
      return nodos.find((n) => n.id === id)?.tipo ?? null;
    },
    async arbol() {
      return [];
    },
    async pedirArchivos() { throw new SinServidor(); },
    async fichasDeArchivos() { return []; },
    async buscarNodos({ texto, tipo }) {
      if (texto === "se cae") throw new Error("sin conexión");
      // Como la de verdad: alguna palabra del título, sin exigir mayúsculas.
      const calza = (n: Nodo) => texto!.toLowerCase().split(/\s+/).some((p) => n.titulo.toLowerCase().includes(p));
      return { nodos: nodos.filter((n) => (!texto || calza(n)) && (!tipo || n.tipo === tipo)), calces: new Map(), total: null };
    },
    async verNodo(id) {
      const nodo = nodos.find((n) => n.id === id);
      return nodo ? { nodo, vecinos: [] } : null;
    },
    async crearNodo(n) {
      const nodo = { ...n, id: `n${nodos.length + 1}` };
      nodos.push(nodo);
      return nodo;
    },
    async actualizarNodo(id, cambios, reemplazar) {
      conversaciones.push(conversacion);
      const nodo = nodos.find((n) => n.id === id)!;
      if (reemplazar) cambios = { ...cambios, contenido: aplicarReemplazos(nodo.contenido, reemplazar) };
      Object.assign(nodo, cambios);
      return nodo;
    },
    async conectar(o, r, d) {
      conexiones.push(`${o}-${r}->${d}`);
    },
    async conFechaHasta() {
      return nodos;
    },
  };
  return yo;
}

async function llamar(repo: Repositorio, cuerpo: unknown) {
  const res = await atenderPost(
    new Request("http://x/mcp", { method: "POST", body: JSON.stringify(cuerpo) }),
    repo,
  );
  return { status: res.status, json: res.status === 202 ? null : await res.json() };
}

test("initialize acepta la versión pedida y anuncia herramientas", async () => {
  const { json } = await llamar(repoFalso(), {
    jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" },
  });
  assert.equal(json.result.protocolVersion, "2025-06-18");
  assert.ok(json.result.capabilities.tools);
});

test("las notificaciones responden 202 sin cuerpo", async () => {
  const { status } = await llamar(repoFalso(), { jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(status, 202);
});

test("tools/list incluye las 27 herramientas", async () => {
  const { json } = await llamar(repoFalso(), { jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.deepEqual(
    json.result.tools.map((t: any) => t.name).sort(),
    ["actualizar_nodo", "agenda_de_hoy", "anotar_registro", "archivar_bloque", "borrar_nodo", "borrar_registro", "buscar_archivos", "buscar_nodos", "cambiar_bloque", "cierre_del_dia",
     "conectar_nodos", "consultar_registros", "crear_bloque", "crear_nodo", "desconectar_nodos", "editar_registro", "guardar_imagen_o_letra", "guardar_tipo", "guia_de_bloques", "leer_archivo",
     "listar_tipos", "mover_nodos", "que_cambio", "ver_arbol", "ver_bloques", "ver_historial", "ver_nodo"],
  );
});

test("crear_nodo lo deja dentro de su carpeta (por ruta) y conecta lo demás", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "p1", tipo: "proyecto", titulo: "Proyecto Martita", ruta: "Proyectos / Proyecto Martita" });
  const { json } = await llamar(repo, {
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "crear_nodo", arguments: {
      tipo: "tarea", titulo: "Probar MCP", dentro: "proyectos/proyecto martita", conectar_a: [{ relacion: "trata_sobre", destino_id: "r1" }],
    } },
  });
  assert.equal(json.result.isError, undefined);
  assert.equal(repo.nodos[1].padre_id, "p1");
  assert.equal(json.result.structuredContent.resultado.aviso, undefined);
  assert.deepEqual(repo.conexiones, ["n2-trata_sobre->r1"]);
});

test("crear_nodo sin 'dentro' lo deja en la Bandeja y avisa", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "b1", tipo: "area", titulo: "Bandeja", ruta: "Bandeja" },
                  { id: "b2", tipo: "topico", titulo: "Bandeja", ruta: "Correo / Bandeja" });
  const { json } = await llamar(repo, {
    jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "crear_nodo", arguments: { tipo: "tarea", titulo: "Suelta" } },
  });
  assert.equal(repo.nodos[2].padre_id, "b1"); // la ruta completa gana sobre «termina en»
  assert.match(json.result.structuredContent.resultado.aviso, /Bandeja/);
});

test("un error de herramienta vuelve como isError, no como error de protocolo", async () => {
  const { json } = await llamar(repoFalso(), {
    jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "ver_nodo", arguments: { id: "nada" } },
  });
  assert.equal(json.result.isError, true);
  assert.match(json.result.content[0].text, /No existe/);
});

test("ver_nodo trae lo de adentro (un nivel) y los vecinos, sin su contenido", async () => {
  const repo = repoFalso();
  const largo = { id: "v1", tipo: "nota", titulo: "Nota larga", contenido: "x".repeat(50_000), estado: null };
  repo.verNodo = async () => ({
    nodo: { id: "p1", tipo: "proyecto", titulo: "Proyecto", contenido: "detalle" },
    vecinos: [{ nodo: largo, relacion: "pertenece_a", direccion: "entra", profundidad: 1 }],
  });
  repo.arbol = async () => [
    { id: "p1", titulo: "Proyecto", tipo: "proyecto", modulo: "General", orden: 1, padre_id: null },
    { id: "h1", titulo: "Tarea", tipo: "tarea", modulo: "General", orden: 2, estado: "Por hacer", padre_id: "p1" },
    { id: "h2", titulo: "Nieta", tipo: "tarea", modulo: "General", orden: 2, padre_id: "h1" },
  ];
  const { json } = await llamar(repo, {
    jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "ver_nodo", arguments: { id: "p1" } },
  });
  const r = JSON.parse(json.result.content[0].text);
  assert.equal(r.nodo.contenido, "detalle");
  assert.deepEqual(r.adentro, [{ id: "h1", titulo: "Tarea", tipo: "tarea", estado: "Por hacer" }]); // solo un nivel
  assert.deepEqual(r.vecinos, [
    { id: "v1", titulo: "Nota larga", tipo: "nota", estado: null, relacion: "pertenece_a", direccion: "entra", profundidad: 1 },
  ]);
});

test("método y herramienta desconocidos dan error JSON-RPC", async () => {
  const a = await llamar(repoFalso(), { jsonrpc: "2.0", id: 5, method: "otra/cosa" });
  assert.equal(a.json.error.code, -32601);
  const b = await llamar(repoFalso(), { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "x" } });
  assert.equal(b.json.error.code, -32602);
});

test("JSON inválido da 400", async () => {
  const res = await atenderPost(new Request("http://x/mcp", { method: "POST", body: "{" }), repoFalso());
  assert.equal(res.status, 400);
});

test("dibujarArbol agrupa por módulo, ordena, sangra, cuenta y salta lo Hecho", () => {
  const fila = (id: string, titulo: string, tipo: string, modulo: string, orden: number, padre_id: string | null, estado?: string) =>
    ({ id, titulo, tipo, modulo, orden, padre_id, estado });
  const filas = [
    fila("t2", "Tarea hecha", "tarea", "Productividad", 14, "p1", "Hecho"),
    fila("a1", "Universidad", "area", "General", 1, null),
    fila("x1", "Arroz", "alimento", "Dieta", 41, null),
    fila("p1", "Proyecto BD", "proyecto", "Productividad", 13, "a1", "En curso"),
    fila("t1", "Diseñar MER", "tarea", "Productividad", 14, "p1", "Por hacer"),
    fila("v1", "Tema vacío", "topico", "General", 2, "a1"),
  ];
  assert.deepEqual(dibujarArbol(filas), [
    "# General",
    "Universidad [area] (3) #a1",
    "  Tema vacío [topico] #v1",
    "  Proyecto BD [proyecto, En curso] (1) #p1",
    "    Diseñar MER [tarea, Por hacer] #t1",
    "# Dieta",
    "Arroz [alimento] #x1",
  ]);
  assert.equal(dibujarArbol(filas, { conHechos: true }).length, 8);
  // Si el padre no vino (ej. se pidió "desde" un nodo), ese nodo es la raíz.
  assert.deepEqual(dibujarArbol(filas.filter((f) => f.id !== "a1")).slice(0, 2), ["# General", "Tema vacío [topico] #v1"]);
  // Paso 129: solo carpetas (un tipo carpeta vacío también cuenta) y hasta cierta profundidad.
  assert.deepEqual(dibujarArbol(filas, { soloCarpetas: true, carpetas: new Set(["topico"]) }), [
    "# General",
    "Universidad [area] (3) #a1",
    "  Tema vacío [topico] #v1",
    "  Proyecto BD [proyecto, En curso] (1) #p1",
  ]);
  assert.deepEqual(dibujarArbol(filas, { soloCarpetas: true, profundidad: 1 }), ["# General", "Universidad [area] (3) #a1"]);
});

test("completarIds cambia ids cortos por completos, también dentro de listas, y avisa si no calzan", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "aaaa1111-0000-4000-8000-000000000001", tipo: "area", titulo: "A" },
                  { id: "bbbb2222-0000-4000-8000-000000000002", tipo: "proyecto", titulo: "B" },
                  { id: "bbbb2299-0000-4000-8000-000000000003", tipo: "proyecto", titulo: "C" });
  const r: any = await completarIds({
    id: "#aaaa1111", ids: ["bbbb2222"], titulo: "aaaa1111", desde: "2026-11-01",
    conectar_a: [{ relacion: "pertenece_a", destino_id: "#bbbb2299" }],
  }, repo);
  assert.equal(r.id, "aaaa1111-0000-4000-8000-000000000001");
  assert.deepEqual(r.ids, ["bbbb2222-0000-4000-8000-000000000002"]);
  assert.equal(r.titulo, "aaaa1111"); // un título nunca se toca
  assert.equal(r.desde, "2026-11-01"); // una fecha no parece id
  assert.equal(r.conectar_a[0].destino_id, "bbbb2299-0000-4000-8000-000000000003");
  await assert.rejects(completarIds({ id: "#bbbb22" }, repo), /varios nodos/);
  // en «dentro» también vale la ruta; si calza con varias carpetas o ninguna, lo dice
  repo.nodos[1].ruta = "Proyectos / B";
  repo.nodos[2].ruta = "Universidad / B";
  assert.equal(((await completarIds({ dentro: "universidad › b" }, repo)) as any).dentro, "bbbb2299-0000-4000-8000-000000000003");
  await assert.rejects(completarIds({ dentro: "B" }, repo), /varias carpetas: Proyectos \/ B \| Universidad \/ B/);
  await assert.rejects(completarIds({ dentro: "Nada" }, repo), /No encontré la carpeta/);
  await assert.rejects(completarIds({ id: "#cccccc" }, repo), /No existe/);
});

test("anotar_registro guarda y rechaza clases inventadas", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "debito", tipo: "cuenta", titulo: "Débito" }, { id: "comida", tipo: "categoria", titulo: "Comida" });
  const llamada = (args: unknown) => llamar(repo, { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "anotar_registro", arguments: args } });
  const ok = await llamada({ clase: "gasto", nodo_id: "debito", otro_id: "comida", valor: 5000, unidad: "CLP" });
  assert.equal(ok.json.result.isError, undefined);
  assert.equal(repo.anotados[0].valor, 5000);
  const mal = await llamada({ clase: "propina", valor: 1 });
  assert.equal(mal.json.result.isError, true);
});

test("resumirRegistros cuenta, suma y agrupa", () => {
  const filas = [
    { clase: "gasto", fecha: "2026-10-01T12:00:00Z", valor: 5000, otro: "Comida" },
    { clase: "gasto", fecha: "2026-10-02T12:00:00Z", valor: 3000, otro: "Comida" },
    { clase: "gasto", fecha: "2026-11-01T12:00:00Z", valor: 9000, otro: "Transporte" },
  ];
  const r = resumirRegistros(filas, "otro");
  assert.equal(r.cantidad, 3);
  assert.equal(r.suma, 17000);
  assert.deepEqual(r.grupos, [
    { grupo: "Transporte", cantidad: 1, suma: 9000 },
    { grupo: "Comida", cantidad: 2, suma: 8000 },
  ]);
  assert.equal(r.ultimos[0].fecha, "2026-11-01T12:00:00Z");
  assert.deepEqual(resumirRegistros(filas, "mes").grupos?.map((g) => g.grupo), ["2026-10", "2026-11"]);
});

test("borrar_nodo solo borra lo archivado", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "a", tipo: "tarea", titulo: "Activa" }, { id: "b", tipo: "tarea", titulo: "Vieja", archivado: true });
  const borrar = (id: string) => llamar(repo, { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "borrar_nodo", arguments: { id } } });
  assert.equal((await borrar("a")).json.result.isError, true);
  assert.equal((await borrar("b")).json.result.isError, undefined);
  assert.deepEqual(repo.nodos.map((n) => n.id), ["a"]);
});

test("mover_nodos cambia la carpeta y no toca las conexiones", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "t1", tipo: "tarea", titulo: "A", padre_id: "viejo" }, { id: "t2", tipo: "tarea", titulo: "B", padre_id: "viejo" },
                  { id: "nuevo", tipo: "proyecto", titulo: "Nuevo", ruta: "Proyectos / Nuevo" });
  repo.conexiones.push("t1-trata_sobre->ramo");
  const { json } = await llamar(repo, {
    jsonrpc: "2.0", id: 11, method: "tools/call",
    params: { name: "mover_nodos", arguments: { ids: ["t1", "t2"], dentro: "Nuevo" } },
  });
  assert.equal(json.result.structuredContent.resultado.movidos, 2);
  assert.deepEqual(repo.nodos.slice(0, 2).map((n) => n.padre_id), ["nuevo", "nuevo"]);
  assert.deepEqual(repo.conexiones, ["t1-trata_sobre->ramo"]);
});

test("revisarProps acepta lo del tipo y explica lo que no calza", () => {
  const tipo = {
    clave: "tarea",
    propiedades: [
      { clave: "estado", nombre: "Estado", tipo: "estado" },
      { clave: "repeticion", nombre: "Repetición", tipo: "seleccion", opciones: ["Ninguna", "Semanal"] },
      { clave: "minutos", nombre: "Minutos", tipo: "numero" },
    ],
  };
  assert.deepEqual(revisarProps(tipo, { repeticion: "Semanal", minutos: 30, notion_id: "x", postit: { x: 1, y: 2 }, vieja: null }), []);
  const mal = revisarProps(tipo, { Prioridad: "Alta", repeticion: "A veces", minutos: "30", estado: "Hecho" });
  assert.equal(mal.length, 5); // 4 problemas + la lista de propiedades correctas
  assert.match(mal[0], /'Prioridad' no es una propiedad/);
  assert.match(mal[1], /una de: Ninguna, Semanal/);
  assert.match(mal.at(-1)!, /repeticion \(seleccion: Ninguna\/Semanal\)/);
});

test("crear_nodo rechaza props que no son del tipo", async () => {
  const repo = repoFalso();
  const { json } = await llamar(repo, {
    jsonrpc: "2.0", id: 12, method: "tools/call",
    params: { name: "crear_nodo", arguments: { tipo: "tarea", titulo: "X", props: { prioridad: "Alta" } } },
  });
  assert.equal(json.result.isError, true);
  assert.equal(repo.nodos.length, 0);
});

// ---------- Paso 47: agenda con clases que se repiten y cierre del día ----------
const RAMO = { id: "bd", titulo: "Base de Datos", tipo: "ramo" };
function semanaDePrueba() {
  const repo = repoFalso();
  repo.nodos.push(
    // Clase los miércoles 08:10 (11:10 UTC) desde agosto, dentro del ramo.
    { id: "c", tipo: "evento", titulo: "Clase BD", fecha: "2026-08-05T11:10:00+00:00", props: { repite: "Cada semana" }, caja: RAMO },
    { id: "e1", tipo: "evento", titulo: "Certamen 1", fecha: "2026-10-28T11:10:00+00:00", props: {}, caja: RAMO }, // pasó, sin nota
    { id: "e2", tipo: "evento", titulo: "Certamen 2", fecha: "2026-11-06T11:10:00+00:00", props: {}, caja: RAMO }, // viene
    { id: "e3", tipo: "evento", titulo: "Test viejo", fecha: "2026-09-01T11:10:00+00:00", props: { nota: 6 }, caja: RAMO },
    { id: "cumple", tipo: "evento", titulo: "Cumpleaños", fecha: "2026-10-01T00:00:00+00:00", props: {} }, // pasó y no se repite
    { id: "t1", tipo: "tarea", titulo: "Atrasada", estado: "Por hacer", fecha: "2026-11-02T00:00:00+00:00" },
    { id: "t2", tipo: "tarea", titulo: "Hoy en la noche", estado: "Por hacer", fecha: "2026-11-05T01:30:00+00:00" }, // 22:30 del 4 en Chile
    { id: "t3", tipo: "tarea", titulo: "Mañana", estado: "Por hacer", fecha: "2026-11-05T00:00:00+00:00" },
  );
  return repo;
}
const herramienta = async (repo: Repositorio, name: string, args: unknown) =>
  (await llamar(repo, { jsonrpc: "2.0", id: 47, method: "tools/call", params: { name, arguments: args } })).json.result.structuredContent.resultado;

test("agenda_de_hoy pone las clases que se repiten y deja fuera los eventos que ya pasaron", async () => {
  const r = await herramienta(semanaDePrueba(), "agenda_de_hoy", { fecha: "2026-11-04", dias: 3 });
  assert.deepEqual(r.atrasadas.map((n: Nodo) => n.id), ["t1"]);
  assert.deepEqual(r.dias.map((d: any) => [d.dia, d.eventos.map((n: Nodo) => n.id), d.tareas.map((n: Nodo) => n.id)]), [
    ["2026-11-04", ["c"], ["t2"]], // miércoles: la clase, y la tarea de las 22:30 cuenta en Chile, no en UTC
    ["2026-11-05", [], ["t3"]],
    ["2026-11-06", ["e2"], []],
  ]);
});

test("cierre_del_dia junta clases con su asistencia, notas pendientes y mañana", async () => {
  const repo = semanaDePrueba();
  let r = await herramienta(repo, "cierre_del_dia", { fecha: "2026-11-04" });
  assert.deepEqual(r.clases, [{ clase: "Clase BD", ramo: "Base de Datos", ramo_id: "bd", fecha: "2026-08-05T11:10:00+00:00", asistencia: null }]);
  assert.deepEqual(r.tareas_de_hoy.map((n: Nodo) => n.id), ["t2"]);
  assert.deepEqual(r.evaluaciones_sin_nota.map((n: Nodo) => n.id), ["e1"]);
  assert.deepEqual(r.manana.tareas.map((n: Nodo) => n.id), ["t3"]);
  assert.deepEqual(r.proximas_evaluaciones.map((n: Nodo) => n.id), ["e2"]);
  assert.ok(r.pasos.length > 3);

  await herramienta(repo, "anotar_registro", { clase: "asistencia", nodo_id: "bd", valor: 1, fecha: "2026-11-04" });
  r = await herramienta(repo, "cierre_del_dia", { fecha: "2026-11-04" });
  assert.equal(r.clases[0].asistencia, 1);
});

// Paso 143: la IA de cualquier cuenta entra por este conector, así que no puede traer nada del servidor ni de Martita
// (panel, archivos, buzón, voz, acciones). Si algún día se agrega, tiene que ser con una revisión de dueño aparte.
// Paso 354: buscar_archivos y leer_archivo son los archivos de cada cuenta en el centro (decisión del 24-dic). La revisión
// aparte la hace el servidor en cada pedido, con la sesión de quien pregunta (sistema/archivos/indice.mjs, crearEntrada).
test("el conector no toca el servidor ni a Martita", async () => {
  const lista: any = await (await atenderPost(new Request("http://x", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }), repoFalso())).json();
  const DEL_CENTRO = new Set(["buscar_archivos", "leer_archivo"]);
  for (const h of lista.result.tools) if (!DEL_CENTRO.has(h.name)) assert.doesNotMatch(h.name, /servidor|martita|archivo|accion|voz|comando/i, h.name);
  const { readFileSync } = await import("node:fs");
  const fuente = readFileSync(new URL("../supabase/functions/mcp/repositorio.ts", import.meta.url), "utf8");
  const tablas = [...fuente.matchAll(/\.(?:from|rpc)\("([a-z_]+)"/g)].map((m) => m[1]);
  assert.ok(tablas.length > 0);
  for (const t of tablas) assert.doesNotMatch(t, /^(servidor|martita)/, `repositorio.ts usa ${t}`);
  assert.doesNotMatch(fuente, /service_role|SERVICE_ROLE/, "el conector no debe usar la llave de administrador");
});

// ---------- Paso 219: MCP liviano ----------
const LARGO = "Primera línea de la nota. ".repeat(40) + "AQUÍ está la palabra tesoro escondida. " + "Relleno final. ".repeat(40);
const llamada = (repo: Repositorio, name: string, args: unknown) => llamar(repo, { jsonrpc: "2.0", id: 219, method: "tools/call", params: { name, arguments: args } });

test("buscar_nodos en fichas devuelve extracto y no el contenido; completo: true devuelve todo", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "n1", tipo: "tarea", titulo: "Larga tesoro", contenido: LARGO, ruta: "A / B", props: { x: 1 } });
  const corto = (await llamada(repo, "buscar_nodos", { texto: "tesoro", formato: "fichas" })).json.result.structuredContent.resultado[0];
  assert.equal(corto.contenido, undefined);
  assert.equal(corto.props, undefined);
  assert.equal(corto.ruta, "A / B");
  assert.equal(corto.largo_contenido, LARGO.length);
  assert.match(corto.extracto, /tesoro/); // el trozo alrededor de lo buscado
  assert.ok(corto.extracto.length <= 310);
  const lleno = (await llamada(repo, "buscar_nodos", { texto: "tesoro", completo: true })).json.result.structuredContent.resultado[0];
  assert.equal(lleno.contenido, LARGO);
});

test("extractoDe: nota corta entera, sin coincidencia el comienzo", () => {
  assert.equal(extractoDe("hola  mundo"), "hola mundo");
  assert.equal(extractoDe(null), "");
  assert.equal(extractoDe("a".repeat(1000), "zzz").length, 301);
  assert.match(extractoDe(LARGO, "TESORO"), /tesoro/);
});

test("actualizar_nodo con reemplazar cambia un trozo y responde corto", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "n1", tipo: "tarea", titulo: "T", contenido: "uno\ndos\ntres $& fin", ruta: "R" });
  const r = (await llamada(repo, "actualizar_nodo", { id: "n1", reemplazar: [{ buscar: "dos", poner: "DOS" }, { buscar: "tres", poner: "3 $&" }] })).json.result;
  assert.equal(repo.nodos[0].contenido, "uno\nDOS\n3 $& $& fin");
  assert.equal(r.structuredContent.resultado.contenido, undefined);
  assert.equal(r.structuredContent.resultado.largo_contenido, repo.nodos[0].contenido!.length);
  assert.equal(r.structuredContent.resultado.id, "n1");
  const e = (await llamada(repo, "actualizar_nodo", { id: "n1", devolver_contenido: true, titulo: "T2" })).json.result;
  assert.equal(e.structuredContent.resultado.contenido, repo.nodos[0].contenido);
});

test("reemplazar: si un 'buscar' no aparece o está repetido, error y no cambia nada", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "n1", tipo: "tarea", titulo: "T", contenido: "a b a c" });
  for (const reemplazar of [[{ buscar: "a", poner: "x" }], [{ buscar: "z", poner: "x" }], [{ buscar: "b", poner: "B" }, { buscar: "z", poner: "x" }], [{ buscar: "", poner: "x" }], []]) {
    const { json } = await llamada(repo, "actualizar_nodo", { id: "n1", titulo: "otro", reemplazar });
    assert.equal(json.result.isError, true);
  }
  assert.equal(repo.nodos[0].contenido, "a b a c");
  assert.equal(repo.nodos[0].titulo, "T");
  assert.match((await llamada(repo, "actualizar_nodo", { id: "n1", reemplazar: [{ buscar: "a", poner: "x" }] })).json.result.content[0].text, /aparece 2 veces/);
  const los2 = await llamada(repo, "actualizar_nodo", { id: "n1", contenido: "x", reemplazar: [{ buscar: "b", poner: "B" }] });
  assert.equal(los2.json.result.isError, true);
});

test("aplicarReemplazos: cada uno ve el resultado del anterior", () => {
  assert.equal(aplicarReemplazos("uno", [{ buscar: "uno", poner: "dos" }, { buscar: "dos", poner: "tres" }]), "tres");
  assert.throws(() => aplicarReemplazos(null, [{ buscar: "x", poner: "y" }]), /no aparece/);
});

test("crear_nodo responde corto (con el id arriba, como lo lee Martita); devolver_contenido lo trae entero", async () => {
  const repo = repoFalso();
  const r = (await llamada(repo, "crear_nodo", { tipo: "tarea", titulo: "N", contenido: "texto largo", dentro: undefined })).json.result.structuredContent.resultado;
  assert.equal(r.id, "n1");
  assert.equal(r.contenido, undefined);
  assert.equal(r.largo_contenido, 11);
  assert.match(r.aviso, /Bandeja/);
  const e = (await llamada(repo, "crear_nodo", { tipo: "tarea", titulo: "M", contenido: "abc", devolver_contenido: true })).json.result.structuredContent.resultado;
  assert.equal(e.contenido, "abc");
});

// Cliente de Supabase falso solo para `nodos`: select/update con eq, y un `actualizado_en` que se mueve en cada UPDATE.
function dbFalsa(fila: any, opciones: { rls?: boolean; alguienEdita?: (f: any) => void } = {}) {
  const registro = { updates: 0, filtros: [] as string[] };
  const db = {
    from() {
      let modo = "select"; let cambios: any; const eqs: [string, unknown][] = [];
      const q: any = {
        select() { return q; },
        update(c: any) { modo = "update"; cambios = c; return q; },
        eq(k: string, v: unknown) { eqs.push([k, v]); return q; },
        maybeSingle() { return Promise.resolve({ data: { ...fila }, error: null }); },
        single() { return Promise.resolve({ data: { ...fila }, error: null }); },
        then(ok: any) {
          if (modo === "update") {
            registro.updates++;
            registro.filtros = eqs.map(([k]) => k);
            const calza = eqs.every(([k, v]) => fila[k] === v);
            if (calza && !opciones.rls) { Object.assign(fila, cambios, { actualizado_en: `t${registro.updates}` }); return ok({ data: [{ ...fila }], error: null }); }
            return ok({ data: [], error: null });
          }
          return ok({ data: [{ ...fila }], error: null });
        },
      };
      // Antes de cada UPDATE puede colarse otra persona.
      const orig = q.update; q.update = (c: any) => { opciones.alguienEdita?.(fila); return orig(c); };
      return q;
    },
  };
  return { db: db as any, registro };
}
const nodoBd = () => ({ id: "n1", titulo: "T", contenido: "uno dos tres", props: { a: 1 }, actualizado_en: "t0", tipos: { clave: "nota" } });

test("reemplazar en la base: compara actualizado_en (no el texto) y recalcula props", async () => {
  const { db, registro } = dbFalsa(nodoBd());
  const repo = crearRepositorio(db, "u");
  const r = await repo.actualizarNodo("n1", { props: { b: 2 } }, [{ buscar: "dos", poner: "2" }]);
  assert.equal(r.contenido, "uno 2 tres");
  assert.deepEqual(r.props, { a: 1, b: 2 });
  assert.deepEqual(registro.filtros, ["id", "actualizado_en"]);
});

test("reemplazar en la base: si otra persona editó entremedio, relee y reaplica (props incluidas)", async () => {
  let veces = 0;
  const { db, registro } = dbFalsa(nodoBd(), {
    alguienEdita: (f) => { if (veces++ === 0) { f.contenido = "uno dos tres CUATRO"; f.props = { a: 9 }; f.actualizado_en = "tX"; } },
  });
  // La primera lectura ya ve lo viejo? No: la edición ajena ocurre justo antes del UPDATE, tras la lectura.
  const repo = crearRepositorio(db, "u");
  const r = await repo.actualizarNodo("n1", { props: { b: 2 } }, [{ buscar: "dos", poner: "2" }]);
  assert.equal(r.contenido, "uno 2 tres CUATRO"); // no pisó lo ajeno
  assert.deepEqual(r.props, { a: 9, b: 2 });
  assert.equal(registro.updates, 2);
});

test("reemplazar en la base: rechazo por RLS da «sin permiso», sin reintentar", async () => {
  const { db, registro } = dbFalsa(nodoBd(), { rls: true });
  await assert.rejects(crearRepositorio(db, "u").actualizarNodo("n1", {}, [{ buscar: "dos", poner: "2" }]), /Sin permiso/);
  assert.equal(registro.updates, 1);
});

test("extractoDe y el error de reemplazar no parten emojis ni se desalinean con «İ»", () => {
  const e = "😀".repeat(400);
  for (const r of [extractoDe(e), extractoDe("a".repeat(150) + e, "😀😀😀")]) assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(r.replace(/…/g, "")));
  const largo = "İ".repeat(200) + " relleno ".repeat(60) + "tesoro";
  assert.ok(extractoDe(largo, "tesoro").length <= 305);
  assert.throws(() => aplicarReemplazos("x", [{ buscar: "😀".repeat(40), poner: "" }]), (err: Error) => !/[\ud800-\udbff]»/.test(err.message));
});

// ---------- Paso 280: historial en el MCP ----------

const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const entrada = (e: Partial<EntradaHistorial>): EntradaHistorial => ({
  id: 1, cuando: "2026-12-15T15:00:00Z", quien: "sesion:mar", canal: "mcp", tabla: "nodos", fila: ID1, nodo_id: ID1,
  titulo: "Nota", accion: "editar", antes: { estado: "Por hacer" }, despues: { estado: "Hecho" }, ...e,
});

test("inicioDelDia: medianoche de Chile en UTC, en verano y en invierno", () => {
  assert.equal(inicioDelDia("2026-12-15"), "2026-12-15T03:00:00.000Z"); // verano: UTC-3
  assert.equal(inicioDelDia("2026-07-15"), "2026-07-15T04:00:00.000Z"); // invierno: UTC-4
  // Dwight, paso 280: el día que se adelanta el reloj (primer domingo de septiembre) la 00:00 no existe: empieza a la 01:00.
  assert.equal(inicioDelDia("2026-09-06"), "2026-09-06T04:00:00.000Z");
  assert.equal(inicioDelDia("2026-09-05"), "2026-09-05T04:00:00.000Z");
  assert.equal(inicioDelDia("2026-09-07"), "2026-09-07T03:00:00.000Z");
  assert.equal(inicioDelDia("2027-09-05"), "2027-09-05T04:00:00.000Z");
  // El día que se atrasa (primer domingo de abril): el sábado todavía es UTC-3; el domingo ya UTC-4.
  assert.equal(inicioDelDia("2026-04-04"), "2026-04-04T03:00:00.000Z");
  assert.equal(inicioDelDia("2026-04-05"), "2026-04-05T04:00:00.000Z");
  // Días del cambio de hora: el comienzo del día siguiente siempre es después, con 23 a 25 horas entre medio.
  for (const d of ["2026-04-04", "2026-04-05", "2026-09-05", "2026-09-06", "2027-04-03", "2027-09-04"]) {
    const sig = new Date(d + "T12:00:00Z"); sig.setUTCDate(sig.getUTCDate() + 1);
    const horas = (Date.parse(inicioDelDia(sig.toISOString().slice(0, 10))) - Date.parse(inicioDelDia(d))) / 36e5;
    assert.ok(horas >= 23 && horas <= 25, `${d}: ${horas} horas`);
  }
});

test("limpiarConversacion: solo ASCII visible (va en un encabezado), sin tildes, hasta 200", () => {
  assert.equal(limpiarConversacion("Sesión «Paso 280» · 😀 ok\n"), "Sesion Paso 280 ok");
  assert.equal(limpiarConversacion("   "), null);
  assert.equal(limpiarConversacion(undefined), null);
  assert.equal(limpiarConversacion(42), "42");
  assert.equal(limpiarConversacion("x".repeat(300))!.length, 200);
});

test("conversacion: va al historial con su propio repo y no llega como campo del nodo", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: ID1, tipo: "tarea", titulo: "A" }, { id: ID2, tipo: "tarea", titulo: "B" });
  // Dos llamadas en un mismo POST, cada una con su conversación: no se pisan.
  const { json } = await llamar(repo, [
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "actualizar_nodo", arguments: { id: ID1, estado: "Hecho", conversacion: "chat uno" } } },
    { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "actualizar_nodo", arguments: { id: ID2, estado: "Hecho", conversacion: "chat dos" } } },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "actualizar_nodo", arguments: { id: ID2, titulo: "B2" } } },
  ]);
  assert.ok(json.every((r: any) => !r.result.isError));
  assert.deepEqual([...repo.conversaciones].sort(), ["chat dos", "chat uno", null].sort());
  assert.equal((repo.nodos[0] as any).conversacion, undefined);
  assert.equal((repo.nodos[1] as any).conversacion, undefined);
  // Las que escriben la anuncian; las que leen no.
  const { json: lista } = await llamar(repo, { jsonrpc: "2.0", id: 4, method: "tools/list" });
  const con = lista.result.tools.filter((t: any) => t.inputSchema.properties?.conversacion).map((t: any) => t.name).sort();
  assert.deepEqual(con, ["actualizar_nodo", "anotar_registro", "borrar_nodo", "borrar_registro", "conectar_nodos", "crear_nodo",
    "desconectar_nodos", "editar_registro", "guardar_tipo", "mover_nodos"]);
});

test("ver_nodo marca abierto, trae la última edición con nombre y no falla si marcar falla", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: ID1, tipo: "nota", titulo: "A", actualizado_en: "2026-12-15T19:45:00Z", editado_quien: "sesion:mar", ediciones: 3 });
  const r = await herramienta(repo, "ver_nodo", { id: ID1 });
  assert.deepEqual(repo.abiertos, [ID1]);
  assert.deepEqual(r.nodo.ultima_edicion, { cuando: "2026-12-15 16:45", quien: "Martita", ediciones: 3 });
  assert.equal(r.nodo.actualizado_en, undefined); // no va suelto
  repo.nodos.push({ id: "falla", tipo: "nota", titulo: "Ajena" });
  const f = await herramienta(repo, "ver_nodo", { id: "falla" });
  assert.equal(f.nodo.titulo, "Ajena");
  assert.equal(f.nodo.ultima_edicion, undefined);
});

test("buscar_nodos trae ultima_edicion; sin quién (antes del historial) lo dice", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: ID1, tipo: "nota", titulo: "Vieja", actualizado_en: "2026-07-15T16:00:00Z", ediciones: 0 });
  const [r] = await herramienta(repo, "buscar_nodos", { texto: "Vieja", formato: "fichas" });
  assert.deepEqual(r.ultima_edicion, { cuando: "2026-07-15 12:00", quien: "sin dato (antes del historial)", ediciones: 0 });
  assert.equal(r.editado_quien, undefined);
});

test("ver_historial: de un nodo, con nombres y valores largos cortados; detalle los trae enteros", async () => {
  const repo = repoFalso();
  const largo = "x".repeat(500);
  repo.entradas.push(
    entrada({ id: 3, antes: { contenido: "a" }, despues: { contenido: largo }, conversacion: "chat uno" }),
    entrada({ id: 2, tabla: "conexiones", nodo_id: ID2, otro_id: ID1, accion: "conectar", antes: null,
      despues: { id: "c1", owner_id: "u", relacion: "usa", origen_id: ID2, destino_id: ID1, valido_hasta: null } }),
    entrada({ id: 1, nodo_id: ID2, titulo: "Otra" }),
  );
  const r = await herramienta(repo, "ver_historial", { id: ID1 });
  assert.deepEqual(r.cambios.map((c: any) => c.id), [3, 2]);
  const [edicion, conexion] = r.cambios;
  assert.equal(edicion.quien, "Martita");
  assert.equal(edicion.cuando, "2026-12-15 12:00");
  assert.equal(edicion.conversacion, "chat uno");
  assert.match(edicion.cambios.contenido.despues, /… \(500 caracteres\)$/);
  assert.equal(edicion.cambios.contenido.antes, "a");
  // Al crear o conectar viene la fila entera: sin lo que pone la base ni lo vacío.
  assert.equal(conexion.en, "conexiones");
  assert.deepEqual(Object.keys(conexion.cambios).sort(), ["destino_id", "origen_id", "relacion"]);
  const d = await herramienta(repo, "ver_historial", { id: ID1, detalle: true, limite: 1 });
  assert.equal(d.cambios[0].cambios.contenido.despues, largo);
  assert.match(d.aviso, /Hay más/);
});

test("ver_historial: sin nodo es un rango de días de Chile; fechas malas dan error", async () => {
  const repo = repoFalso();
  await herramienta(repo, "ver_historial", { desde: "2026-12-14", hasta: "2026-12-15" });
  assert.deepEqual(repo.pedidosHistorial.at(-1), {
    nodo: undefined, desde: "2026-12-14T03:00:00.000Z", hasta: "2026-12-16T03:00:00.000Z",
    quien: undefined, conversacion: undefined, archivados: false, limite: 30,
  });
  const { json } = await llamada(repo, "ver_historial", { desde: "ayer" });
  assert.ok(json.result.isError);
  const { json: j2 } = await llamada(repo, "ver_historial", { desde: "2026-12-15", hasta: "2026-12-14" });
  assert.ok(j2.result.isError);
  const { json: j3 } = await llamada(repo, "ver_historial", { id: "no-es-un-id,owner_id.eq.x" });
  assert.ok(j3.result.isError);
});

test("que_cambio agrupa por quién y por tema, corto", async () => {
  const repo = repoFalso();
  repo.nodos.push(
    { id: ID1, tipo: "tarea", titulo: "C2", ruta: "Proyectos / Proyecto Martita / Construcción / C2" },
    { id: ID2, tipo: "ramo", titulo: "BD", ruta: "Universidad / BD" },
  );
  repo.entradas.push(
    entrada({ id: 1, nodo_id: ID1, titulo: "C2", conversacion: "chat uno" }),
    entrada({ id: 2, nodo_id: ID1, titulo: "C2" }),
    entrada({ id: 3, nodo_id: ID2, titulo: "BD", accion: "crear" }),
    entrada({ id: 4, quien: "cliente:abc", nodo_id: "33333333-3333-4333-8333-333333333333", titulo: "Borrada", accion: "borrar" }),
    entrada({ id: 5, quien: "cliente:abc", tabla: "disposiciones", nodo_id: null, fila: "inicio", titulo: null }),
  );
  const r = await herramienta(repo, "que_cambio", { fecha: "2026-12-15" });
  assert.equal(r.cambios, 5);
  assert.deepEqual(repo.pedidosHistorial.at(-1), { desde: "2026-12-15T03:00:00.000Z", hasta: "2026-12-16T03:00:00.000Z", limite: 1000, liviano: true });
  const [martita, otro] = r.por_quien;
  assert.equal(martita.quien, "Martita");
  assert.equal(martita.cambios, 3);
  assert.deepEqual(martita.conversaciones, ["chat uno"]);
  assert.deepEqual(martita.temas.map((t: any) => [t.tema, t.cambios]), [["Proyectos / Proyecto Martita", 2], ["Universidad", 1]]);
  assert.deepEqual(martita.temas[0].cosas, ["C2 (editar ×2)"]);
  assert.equal(otro.quien, "cliente:abc");
  assert.deepEqual(otro.temas.map((t: any) => t.tema).sort(), ["(ya no existe)", "Páginas"]);
  const vacio = await herramienta(repoFalso(), "que_cambio", { fecha: "2026-12-01" });
  assert.equal(vacio.cambios, 0);
});

test("ver_nodo y buscar_nodos traen las propiedades propias sin dejar las columnas sueltas", async () => {
  const repo = repoFalso();
  repo.nodos.push({
    id: ID1, tipo: "nota", titulo: "Vieja", contenido: "hola", creado_en: "2026-07-15T16:00:00Z", creado_quien: "sesion:mar",
    creado_canal: "mcp", archivado_en: "2026-07-16T16:00:00Z", abierto_en: "2026-07-17T16:00:00Z",
  });
  repo.verNodo = async () => ({ nodo: repo.nodos[0], vecinos: [], conexiones: 2 });
  const { nodo } = await herramienta(repo, "ver_nodo", { id: ID1 });
  const creado = { cuando: "2026-07-15 12:00", quien: "Martita", por: "mcp" };
  assert.deepEqual([nodo.creado, nodo.abierto, nodo.archivado_en, nodo.largo_contenido, nodo.conexiones],
    [creado, "2026-07-17 12:00", "2026-07-16 12:00", 4, 2]);
  const [r] = await herramienta(repo, "buscar_nodos", { texto: "Vieja", formato: "fichas" });
  assert.deepEqual(r.creado, creado);
  for (const x of [nodo, r]) assert.deepEqual(["creado_en", "creado_quien", "creado_canal", "abierto_en"].filter((k) => k in x), []);
});

test("que_cambio: lo archivado sale en el tema de su carpeta; lo borrado, «(ya no existe)»", async () => {
  const repo = repoFalso();
  repo.nodos.push(
    { id: ID1, tipo: "proyecto", titulo: "Martita", ruta: "Proyectos / Martita" },
    { id: "arch", tipo: "proyecto", titulo: "Viejo", archivado: true, padre_id: ID1 },
    { id: ID2, tipo: "nota", titulo: "Nota", archivado: true, padre_id: "arch" },
    { id: "a", tipo: "nota", titulo: "A", padre_id: "b" }, // un ciclo no la deja pegada
    { id: "b", tipo: "nota", titulo: "B", padre_id: "a" },
  );
  repo.entradas.push(
    entrada({ id: 1, nodo_id: ID2, titulo: "Nota", accion: "archivar" }),
    entrada({ id: 2, nodo_id: "borrado", titulo: "Borrada", accion: "borrar" }),
    entrada({ id: 3, nodo_id: "a", titulo: "A" }),
  );
  const r = await herramienta(repo, "que_cambio", { fecha: "2026-12-15" });
  const temas = r.por_quien[0].temas.map((t: any) => t.tema);
  assert.ok(temas.includes("Proyectos / Martita"), temas.join());
  assert.ok(temas.includes("(ya no existe)"), temas.join());
});

test("repositorio.historial: filtros que llegan a Supabase (nodo como nodo u otro, sin archivados, lo nuevo primero)", async () => {
  const llamadas: [string, ...unknown[]][] = [];
  const q: any = new Proxy({}, {
    get: (_t, k: string) => k === "then"
      ? (ok: any) => ok({ data: [], error: null })
      : (...a: unknown[]) => { llamadas.push([k, ...a]); return q; },
  });
  const db: any = { from: (t: string) => { llamadas.push(["from", t]); return q; } };
  await crearRepositorio(db, "u").historial({ nodo: ID1, desde: "d", hasta: "h", limite: 5 });
  assert.deepEqual(llamadas, [
    ["from", "historial"], ["select", llamadas[1][1]], ["eq", "archivado", false], ["or", `nodo_id.eq.${ID1},otro_id.eq.${ID1}`],
    ["gte", "cuando", "d"], ["lt", "cuando", "h"], ["order", "id", { ascending: false }], ["limit", 5],
  ]);
  assert.equal(crearRepositorio(db, "u").conConversacion, undefined); // sin fábrica de clientes no hay conversación
  const otro: any = { from: () => q };
  assert.ok(crearRepositorio(db, "u", () => otro).conConversacion!("x"));
});

test("guardar_imagen_o_letra revisa antes de guardar, y crear_bloque dice qué falta o no se verá", async () => {
  const repo = repoFalso(), id = "11111111-1111-1111-1111-111111111111";
  const usa = async (name: string, args: any) => (await llamar(repo, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json.result;
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"), Buffer.from([0, 0, 0, 40, 0, 0, 0, 30])]);
  const bien = await usa("guardar_imagen_o_letra", { bloque: id, nombre: "foto", datos: png.toString("base64") });
  assert.equal(bien.structuredContent.resultado.mide, "40 × 30");
  for (const mas of [{ nombre: "Foto.png" }, { nombre: "../x" }, { datos: "%%%" }, { datos: Buffer.from("<svg onload=x>").toString("base64") }, { bloque: "x" }])
    assert.equal((await usa("guardar_imagen_o_letra", { bloque: id, nombre: "foto", datos: png.toString("base64"), ...mas })).isError, true, JSON.stringify(mas));
  const r0 = (await usa("crear_bloque", { nombre: "x", codigo: `centro.dibujar('<img src="archivo:foto"><img src="archivo:otra"><use href="#a"/>', "@import 'x'")`, pagina: "hoy" }));
  assert.ok(!r0.isError, r0.content?.[0]?.text);
  const r = r0.structuredContent.resultado;
  assert.match(r.faltan_archivos, /: otra$/);
  assert.equal(r.no_va_a_verse.length, 2);
  puestos.length = guardados.length = 0; // los comparten las pruebas de abajo
});
test("crear_bloque: revisa el manifiesto, no da permisos y no manda a aceptar nada", async () => {
  const repo = repoFalso();
  const crear = async (mas: Record<string, unknown>) => (await llamar(repo, { jsonrpc: "2.0", id: 1, method: "tools/call",
    params: { name: "crear_bloque", arguments: { nombre: "Dólar", codigo: "centro.dibujar('x')", dentro: "pag", ...mas } } })).json.result;
  repo.listarTipos = async () => [{ clave: "tarea" }];
  repo.idsConRuta = async (r) => [{ id: r, ruta: r }];
  const bien = (await crear({ permisos: ["leer:nodos:tarea", "crear:nodos:tarea"], sitios: ["https://a.example.com/dolar"], internet: true, escribir: true })).structuredContent.resultado;
  assert.equal(bien.encendido, true);
  assert.equal(bien.la_persona_debe_aceptar_en_la_web, undefined); // paso 358: el bloque es suyo, no pide permisos
  assert.deepEqual(Object.keys(guardados.at(-1)).sort(), ["bloque", "codigo", "manifiesto", "nombre", "pagina", "para_que"], "nada más llega a la base");
  assert.match((await crear({ dentro: "otra" })).structuredContent.resultado.aviso, /no es una página/);
  const antes = guardados.length;
  for (const mal of [{ permisos: ["borrar:nodos:tarea"] }, { permisos: ["leer:nodos:clave"] }, { permisos: ["leer:nodos:nada"] }, { sitios: ["http://a.example.com/"] }, { sitios: ["https://192.168.1.1/"] }, { nombre: "" }, { codigo: "" }])
    assert.equal((await crear(mal)).isError, true, JSON.stringify(mal));
  assert.equal(guardados.length, antes);
  // Paso 307: en una página fija, con pagina en vez de dentro.
  const fija = (await crear({ dentro: undefined, pagina: "hoy" })).structuredContent.resultado;
  assert.match(fija.queda_en, /«Hoy»/);
  assert.equal(fija.aviso, undefined);
  assert.deepEqual(puestos, [["b", "hoy"]]);
  assert.equal(guardados.at(-1).pagina, undefined, "«hoy» no llega donde va un id");
  const van = guardados.length;
  for (const mal of [{ dentro: undefined }, { pagina: "hoy" }, { dentro: undefined, pagina: "ajustes" }, { dentro: undefined, pagina: "toString" }])
    assert.equal((await crear(mal)).isError, true, JSON.stringify(mal));
  assert.equal(guardados.length, van);
  assert.match((await crear({ dentro: undefined, pagina: "historial" })).structuredContent.resultado.aviso, /No lo crees de nuevo/);
});

// Paso 354: los archivos del centro.
const usar = async (repo: Falso, name: string, args: Record<string, unknown>) => (await llamar(repo, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json.result;
const ARCHIVO = "aaaaaaaa-0000-4000-8000-000000000001", RAMO_1 = "bbbbbbbb-0000-4000-8000-000000000001";
test("buscar_archivos y leer_archivo: le preguntan al servidor y dicen carpeta, página y qué falta", async () => {
  const repo = repoFalso(), pedidos: any[] = [];
  repo.nodos.push({ id: RAMO_1, tipo: "ramo", titulo: "Física", ruta: "Universidad / Física" });
  repo.rutas = async (ids) => new Map(ids.filter((i) => i === RAMO_1).map((i) => [i, "Universidad / Física"]));
  repo.pedirArchivos = async (que, cuerpo) => {
    pedidos.push([que, cuerpo]);
    const a = { id: ARCHIVO, nodo: RAMO_1, nombre: "guía.pdf", tamano: 5, tipo: "application/pdf", subido: "2026-12-25", texto: "listo", paginas: 9 };
    return que === "buscar" ? { archivos: [{ ...a, partes: [{ pagina: 4, extracto: "la entropía" }] }, { ...a, texto: "sin_texto", paginas: 0, partes: [] }], hay_mas: false, leyendo: 1 } : { archivo: a, paginas: [{ pagina: 4, texto: "la entropía crece" }], sigue: 5 };
  };
  const r = (await usar(repo, "buscar_archivos", { texto: "entropía", dentro: "bbbbbbbb" })).structuredContent.resultado;
  assert.deepEqual(pedidos[0], ["buscar", { texto: "entropía", limite: 10, nodos: [RAMO_1] }]);
  assert.deepEqual([r.archivos[0].archivo, r.archivos[0].carpeta, r.archivos[0].partes[0].pagina, r.archivos[0].texto], [ARCHIVO, "Universidad / Física", 4, undefined]);
  assert.match(r.archivos[1].texto, /no tiene texto/);
  assert.match(r.leyendo, /1 archivo/);
  const l = (await usar(repo, "leer_archivo", { archivo: ARCHIVO, pagina: 4 })).structuredContent.resultado;
  assert.deepEqual(pedidos[1], ["leer", { archivo: ARCHIVO, desde: 4, hasta: 8 }]);
  assert.deepEqual([l.leido[0].texto, l.sigue], ["la entropía crece", 5]);
  for (const mal of [{ archivo: "aaaaaaaa" }, { archivo: ARCHIVO, pagina: 0 }, { archivo: ARCHIVO, pagina: 3, hasta_pagina: 1 }]) assert.equal((await usar(repo, "leer_archivo", mal)).isError, true);
  assert.equal(pedidos.length, 2);
});
test("con el servidor de los archivos apagado: busca por nombre en las fichas y lo dice; ver_nodo muestra los suyos", async () => {
  const repo = repoFalso(), ficha = { id: ARCHIVO, nodo_id: RAMO_1, nombre: "Guía de Física.pdf", tipo: "application/pdf", tamano: 5, subido: "2026-12-25" };
  repo.nodos.push({ id: RAMO_1, tipo: "ramo", titulo: "Física" });
  repo.fichasDeArchivos = async (nodos) => (!nodos || nodos.includes(RAMO_1) ? [ficha] : []);
  const r = (await usar(repo, "buscar_archivos", { texto: "guia fisica" })).structuredContent.resultado;
  assert.equal(r.archivos[0].archivo, ARCHIVO);
  assert.match(r.aviso, /solo por nombre/);
  assert.deepEqual((await usar(repo, "buscar_archivos", { texto: "química" })).structuredContent.resultado.archivos, []);
  assert.match((await usar(repo, "leer_archivo", { archivo: ARCHIVO })).content[0].text, /no contesta/);
  assert.deepEqual((await usar(repo, "ver_nodo", { id: RAMO_1 })).structuredContent.resultado.archivos, [{ archivo: ARCHIVO, nombre: ficha.nombre, tamano: 5, subido: ficha.subido }]);
  repo.fichasDeArchivos = async () => { throw new Error("x"); };
  assert.equal((await usar(repo, "ver_nodo", { id: RAMO_1 })).isError, undefined);
});
test("crearPedirArchivos: manda la sesión, y distingue «no contesta» de «no se puede»", async () => {
  let responde: () => Promise<Response>, visto: any;
  const pedir = crearPedirArchivos("https://s", "tok", (async (u: string, o: any) => { visto = [u, o.headers.Authorization]; return responde(); }) as any);
  responde = async () => Response.json({ archivos: [] });
  assert.deepEqual(await pedir("buscar", {}), { archivos: [] });
  assert.deepEqual(visto, ["https://s/v1/buscar", "Bearer tok"]);
  responde = async () => Response.json({ error: "Los archivos todavía no están abiertos para tu cuenta" }, { status: 403 });
  await assert.rejects(pedir("leer", {}), /todavía no están abiertos/);
  for (const f of [async () => { throw new TypeError("red"); }, async () => new Response("<html>", { status: 502 }), async () => Response.json({ error: "x" }, { status: 500 })]) {
    responde = f as any;
    await assert.rejects(pedir("leer", {}), SinServidor);
  }
});

// Resumen y lectura por secciones.
const NOTA = "aaaaaaaa-1111-4000-8000-000000000001", OTRA = "aaaaaaaa-2222-4000-8000-000000000002";
const LARGA = "## Idea\nUno.\n## Decidido\nDos.\n### Detalle\nTres.\n## Pasos\n" + "x".repeat(11_000);
function conNotas() {
  const repo = repoFalso();
  repo.nodos.push({ id: NOTA, tipo: "nota", titulo: "Larga", contenido: LARGA }, { id: OTRA, tipo: "nota", titulo: "Corta", contenido: "corto" });
  repo.verNodo = async (id) => { const n = repo.nodos.find((x) => x.id === id); return n ? { nodo: n, vecinos: [] } : null; };
  repo.arbol = async () => [];
  repo.listarTipos = async () => [{ clave: "nota", nombre: "Nota", propiedades: [] } as any];
  return repo;
}
const salida = async (repo: Falso, name: string, args: Record<string, unknown>) => {
  const r = await usar(repo, name, args);
  assert.equal(r.isError, undefined, r.content[0].text);
  return r.structuredContent.resultado;
};

test("ver_nodo: entera sigue igual y suma índice; por sección, solo índice o varias de una vez", async () => {
  const repo = conNotas();
  const entera = await salida(repo, "ver_nodo", { id: NOTA });
  assert.equal(entera.nodo.contenido, LARGA);
  assert.equal(entera.nodo.indice.length, 4);
  assert.equal((await salida(repo, "ver_nodo", { id: OTRA })).nodo.indice, undefined);
  const s = await salida(repo, "ver_nodo", { id: NOTA, seccion: "decidido" });
  assert.equal(s.seccion.texto, "## Decidido\nDos.\n### Detalle\nTres.");
  assert.equal(s.contenido, undefined);
  assert.equal(s.titulo, "Larga");
  assert.equal((await salida(repo, "ver_nodo", { id: NOTA, seccion: "3" })).seccion.titulo, "Detalle");
  assert.match((await salida(repo, "ver_nodo", { id: NOTA, seccion: "nada" })).error, /No hay una sección/);
  const i = await salida(repo, "ver_nodo", { id: NOTA, indice: true });
  assert.equal(i.contenido, undefined);
  assert.equal(i.indice.length, 4);
  const { leidos } = await salida(repo, "ver_nodo", { leer: [{ id: NOTA, seccion: "Idea" }, { id: OTRA }, { id: "no-esta" }] });
  assert.equal(leidos[0].seccion.texto, "## Idea\nUno.");
  assert.equal(leidos[1].contenido, "corto");
  assert.match(leidos[2].error, /No existe/);
  assert.equal((await usar(repo, "ver_nodo", {})).isError, true);
  assert.equal((await usar(repo, "ver_nodo", { id: "no-esta", indice: true })).isError, true);
});

test("resumen: se guarda, sale al buscar y al leer, avisa si falta o quedó atrás", async () => {
  const repo = conNotas();
  const corto = await salida(repo, "actualizar_nodo", { id: NOTA, reemplazar: [{ buscar: "Uno.", poner: "Uno nuevo." }] });
  assert.match(corto.aviso, /sin resumen/);
  assert.equal((await salida(repo, "actualizar_nodo", { id: NOTA, estado: "Hecho" })).aviso, undefined);
  assert.equal((await salida(repo, "actualizar_nodo", { id: NOTA, resumen: "  De qué\ttrata  " })).aviso, undefined);
  assert.equal((repo.nodos[0] as any).resumen, "De qué trata");
  assert.equal((await usar(repo, "actualizar_nodo", { id: NOTA, resumen: "a\nb\nc" })).isError, true);
  (repo.nodos[0] as any).viejo = true;
  assert.deepEqual((await salida(repo, "ver_nodo", { id: NOTA })).nodo.resumen, { resumen: "De qué trata", quien: "Martita", cuando: "2026-12-30 12:00", desactualizado: true });
  repo.buscarNodos = async () => ({ nodos: repo.nodos.slice(0, 1), calces: new Map(), total: 1 });
  const lineas = await salida(repo, "buscar_nodos", { texto: "larga" });
  assert.ok(lineas.some((l: string) => /^ {5}Resumen: De qué trata \(Martita, 2026-12-30; DESACTUALIZADO/.test(l)), lineas.join("\n"));
  assert.equal((await salida(repo, "buscar_nodos", { texto: "larga", formato: "fichas" }))[0].resumen.quien, "Martita");
});

test("sin el SQL 0062 todo sigue: se guarda lo demás y se dice que el resumen no quedó", async () => {
  const repo = conNotas();
  repo.resumenes = async () => null;
  const r = await salida(repo, "actualizar_nodo", { id: OTRA, contenido: "nuevo", resumen: "algo" });
  assert.match(r.aviso, /NO se guardó/);
  assert.equal(repo.nodos[1].contenido, "nuevo");
  assert.equal((repo.nodos[1] as any).resumen, undefined);
  assert.equal((await usar(repo, "actualizar_nodo", { id: OTRA, resumen: "algo" })).isError, true);
  assert.equal((await salida(repo, "ver_nodo", { id: NOTA })).nodo.resumen, undefined);
});

// ---------- Revisar al guardar ----------
const crear = async (repo: Repositorio, args: any) => (await llamada(repo, "crear_nodo", args)).json.result;
const CARPETA = "eeee1111-0000-4000-8000-000000000001";
const textoDe = (r: any): string => r.content[0].text;

test("crear_nodo: si ya existe algo muy parecido no crea y lo muestra; con crear_igual, sí", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "aaaa1111-0000-4000-8000-000000000001", tipo: "tarea", titulo: "Renovar el pasaporte", estado: "Por hacer", padre_id: CARPETA });
  const pedido = { tipo: "tarea", titulo: "renovar pasaporte", dentro: CARPETA };
  const r = await crear(repo, pedido);
  assert.equal(r.isError, true); // sin id: quien crea no puede confundirlo con lo suyo
  assert.match(textoDe(r), /No se creó[^]*Renovar el pasaporte \[tarea, Por hacer\] #aaaa1111[^]*actualizar_nodo[^]*crear_igual: true/);
  assert.equal(repo.nodos.length, 1);
  const igual = await crear(repo, { ...pedido, crear_igual: true });
  assert.equal(igual.isError, undefined);
  assert.equal(igual.structuredContent.resultado.aviso, undefined);
  assert.equal("crear_igual" in repo.nodos[1], false);
});

test("crear_nodo: si la búsqueda falla, crea igual; si todo está bien, no agrega nada", async () => {
  const repo = repoFalso();
  assert.equal((await crear(repo, { tipo: "tarea", titulo: "Se cae", dentro: CARPETA })).isError, undefined);
  const r = (await crear(repo, { tipo: "tarea", titulo: "Otra cosa", dentro: CARPETA })).structuredContent.resultado;
  assert.equal("aviso" in r, false);
  assert.equal(repo.nodos.length, 2);
});

test("anotar_registro: un gasto sin cuenta o categoría contesta con las que hay; un ingreso solo pide cuenta", async () => {
  const repo = repoFalso();
  repo.nodos.push({ id: "cccc1111-0000-4000-8000-000000000001", tipo: "cuenta", titulo: "Débito" },
    { id: "dddd1111-0000-4000-8000-000000000001", tipo: "categoria", titulo: "Comida" });
  const [cuenta, categoria] = repo.nodos.map((n) => n.id);
  const anotar = async (args: any) => (await llamada(repo, "anotar_registro", { valor: 1000, ...args })).json.result;
  const nada = await anotar({ clase: "gasto" });
  assert.equal(nada.isError, true);
  assert.match(textoDe(nada), /falta la cuenta y la categoría[^]*nodo_id\): Débito #cccc1111[^]*otro_id\): Comida #dddd1111/);
  const sinCategoria = textoDe(await anotar({ clase: "gasto", nodo_id: cuenta }));
  assert.match(sinCategoria, /falta la categoría\./);
  assert.doesNotMatch(sinCategoria, /Débito/);
  assert.equal((await anotar({ clase: "gasto", nodo_id: categoria, otro_id: cuenta })).isError, true); // cruzados
  assert.match(textoDe(await anotar({ clase: "ingreso" })), /ingreso le falta la cuenta\./);
  assert.equal(repo.anotados.length, 0);
  assert.equal((await anotar({ clase: "gasto", nodo_id: cuenta, otro_id: categoria })).isError, undefined);
  assert.equal((await anotar({ clase: "ingreso", nodo_id: cuenta })).isError, undefined);
  assert.equal((await anotar({ clase: "medida" })).isError, undefined);
  assert.equal(repo.anotados.length, 3);
});

test("actualizar_nodo avisa que una nota creció solo cuando pasa el tope", async () => {
  const repo = repoFalso();
  repo.listarTipos = async () => [{ clave: "nota", propiedades: [] }];
  repo.nodos.push({ id: "n", tipo: "nota", titulo: "Viaje", contenido: "fin", resumen: "r" } as Nodo);
  const cambiar = async (args: any) => (await llamada(repo, "actualizar_nodo", { id: "n", ...args })).json.result.structuredContent.resultado.aviso;
  assert.equal(await cambiar({ contenido: "a".repeat(9_000) + "fin" }), undefined);
  assert.match(await cambiar({ reemplazar: [{ buscar: "fin", poner: "b".repeat(2_000) + "fin" }] }), /11 mil letras/);
  assert.equal(await cambiar({ reemplazar: [{ buscar: "fin", poner: "c fin" }] }), undefined);
  assert.equal(await cambiar({ contenido: "a".repeat(12_000) }), undefined);
});
