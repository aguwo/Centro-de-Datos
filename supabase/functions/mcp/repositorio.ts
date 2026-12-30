// Implementación del Repositorio sobre Supabase.
// El cliente se crea con el token del usuario, así que Row Level Security filtra todo:
// el agente nunca puede leer ni escribir datos de otra persona.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { llaveDeEspera } from "./paginas-fijas.js";
import { aplicarReemplazos } from "./reemplazos.ts";
import { type PedirArchivos, SinServidor } from "./archivos.ts";
import type { Bloque, EntradaHistorial, FilaArbol, Nodo, Registro, RegistroLegible, Repositorio, ResumenGuardado, Tipo, Vecino } from "./servidor.ts";

// Paso 280: actualizado_en, editado_quien y ediciones (0049) salen como `ultima_edicion` en ver_nodo y buscar_nodos.
// Paso 283: creado_en, creado_quien y creado_canal salen como `creado`; archivado_en y abierto_en, en ver_nodo.
const COLUMNAS = "id, titulo, contenido, estado, fecha, props, archivado, padre_id, compartido_en, actualizado_en, editado_quien, ediciones, creado_en, creado_quien, creado_canal, archivado_en, abierto_en, tipos!inner(clave)";
const COLUMNAS_HISTORIAL = "id, cuando, quien, canal, conversacion, tanda, tabla, fila, nodo_id, otro_id, titulo, accion, antes, despues, deshace";
const COLUMNAS_TIPO = "clave, nombre, modulo, orden, color, contiene, propiedades, conexiones";

// Paso 156: lo que está en un proyecto compartido sale marcado «compartido»: puede haberlo escrito otra persona.
function aNodo(fila: any): Nodo {
  const { tipos, compartido_en, ...resto } = fila;
  return { ...resto, tipo: tipos?.clave, ...(compartido_en ? { compartido: true } : {}) };
}

function revisar<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

// usuario: el id de quien llama. Hace falta solo para crear tipos, porque en tipos un dueño vacío
// significa "plantilla para todos" (en las demás tablas el dueño se pone solo).
// clienteConConversacion (paso 280): otro cliente igual, que además manda x-centro-conversacion; lo que se escriba
// con él queda en el historial con esa conversación.
export function crearRepositorio(
  db: SupabaseClient,
  usuario: string,
  clienteConConversacion?: (conversacion: string) => SupabaseClient,
  pedirArchivos: PedirArchivos = () => Promise.reject(new SinServidor()),
): Repositorio {
  async function idDeTipo(clave: string): Promise<string> {
    // Si el usuario tiene su propia versión del tipo, gana sobre la plantilla global.
    const filas = revisar(
      // Solo plantillas y tipos tuyos: desde el paso 156 también se leen los del dueño de un proyecto compartido contigo.
      await db.from("tipos").select("id, owner_id").eq("clave", clave).or(`owner_id.is.null,owner_id.eq.${usuario}`)
        .order("owner_id", { nullsFirst: false }).limit(1),
    );
    if (!filas?.length) throw new Error(`No existe el tipo '${clave}'. Usa listar_tipos para ver los disponibles.`);
    return filas[0].id;
  }

  // Le agrega a cada nodo su ruta en el árbol (paso 19) y la caja donde está (paso 47),
  // para que el agente sepa dónde está cada cosa (ej. de qué ramo es una clase).
  async function conRuta(nodos: Nodo[]): Promise<Nodo[]> {
    if (!nodos.length) return nodos;
    const filas = revisar(await db.from("arbol").select("id, ruta, padre_id").in("id", nodos.map((n) => n.id))) ?? [];
    const padres = [...new Set(filas.map((f: any) => f.padre_id).filter(Boolean))];
    const cajas = padres.length ? revisar(await db.from("arbol").select("id, titulo, tipo").in("id", padres)) ?? [] : [];
    const porId = new Map([...filas, ...cajas].map((f: any) => [f.id, f]));
    return nodos.map((n) => {
      const f: any = porId.get(n.id);
      return { ...n, ruta: f?.ruta, caja: porId.get(f?.padre_id) as Nodo["caja"] };
    });
  }

  async function arbol(desde?: string): Promise<FilaArbol[]> {
    let q = db.from("arbol").select("id, titulo, tipo, modulo, orden, estado, padre_id");
    if (desde) q = q.contains("camino", [desde]); // el nodo y todo lo que tiene adentro
    return (revisar(await q) ?? []) as FilaArbol[];
  }

  // Mientras no esté el SQL 0061: lo último que cambió, como antes. Los ids van de a 100, porque los de una carpeta
  // grande juntos alargan demasiado la dirección y la búsqueda fallaba.
  async function buscarSinOrden({ texto, tipo, estado, archivados, dentro, limite }: Parameters<Repositorio["buscarNodos"]>[0]) {
    const pedir = async (ids?: string[]) => {
      let q = db.from("nodos").select(COLUMNAS).eq("archivado", archivados ?? false);
      if (ids) q = q.in("id", ids);
      if (texto) q = q.textSearch("busqueda", texto, { type: "websearch", config: "spanish" });
      if (tipo) q = q.eq("tipos.clave", tipo);
      if (estado) q = q.eq("estado", estado);
      return (revisar(await q.order("actualizado_en", { ascending: false }).limit(limite)) ?? []) as any[];
    };
    let filas: any[];
    if (dentro) {
      const ids = (await arbol(dentro)).map((f) => f.id).filter((id) => id !== dentro);
      const tandas = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100));
      filas = (await Promise.all(tandas.map(pedir))).flat()
        .sort((a, b) => String(b.actualizado_en).localeCompare(String(a.actualizado_en))).slice(0, limite);
    } else filas = await pedir();
    return { nodos: await conRuta(filas.map(aNodo)), calces: new Map(), total: null };
  }

  // Paso 306: sin el SQL 0051 las tablas no existen; se dice claro.
  const deBloques = <T>(r: { data: T; error: { message: string; code?: string } | null }): T => {
    if (["PGRST205", "PGRST202", "42P01"].includes(r.error?.code ?? "")) throw new Error("Los bloques programados todavía no están disponibles (falta el SQL 0051).");
    return revisar(r);
  };
  return {
    async bloques() {
      const [bs, ps] = await Promise.all([
        db.from("bloques").select("id, owner_id, nombre, para_que, version, pagina_id, archivado").order("creado"),
        db.from("bloque_permisos").select("bloque_id, version, encendido, internet, escribir"),
      ]);
      const permisos = new Map(((deBloques(ps) ?? []) as any[]).map(({ bloque_id, ...p }) => [bloque_id, p]));
      return ((deBloques(bs) ?? []) as any[]).map(({ owner_id, ...b }) => ({ ...b, mio: owner_id === usuario, permisos: permisos.get(b.id) ?? null })) as Bloque[];
    },
    async versionDeBloque(id, version) {
      return deBloques(await db.from("bloque_versiones").select("codigo, manifiesto").eq("bloque_id", id).eq("version", version).maybeSingle()) as any;
    },
    async guardarBloque({ bloque, nombre, para_que, codigo, manifiesto, pagina }) {
      const filas = deBloques(await db.rpc("guardar_bloque", { p_bloque: bloque ?? null, p_nombre: nombre ?? null, p_para_que: para_que ?? null,
        p_codigo: codigo ?? null, p_manifiesto: manifiesto ?? null, p_pagina: pagina ?? null })) as any[];
      return filas[0];
    },
    async archivosDeBloque(id) {
      const { data, error } = await db.from("bloque_archivos").select("nombre, tipo, peso").eq("bloque_id", id).order("nombre");
      return error ? [] : (data as any[]); // sin el SQL 0052 no hay archivos, y lo demás sigue
    },
    async guardarArchivoDeBloque(id, nombre, datos) {
      const { error } = await db.rpc("guardar_archivo_de_bloque", { p_bloque: id, p_nombre: nombre, p_datos: datos });
      if (error) throw new Error(["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code) ? "Guardar archivos en un bloque todavía no está disponible (falta el SQL 0052)." : error.message);
    },
    async archivarBloque(id) {
      deBloques(await db.rpc("archivar_bloque", { p_bloque: id, p_archivado: true }));
    },
    async ponerEnPaginaFija(bloque, pagina) {
      if (pagina === "servidor" && !revisar(await db.rpc("es_dueno_del_servidor"))) throw new Error("esa página solo la tiene la cuenta dueña del servidor");
      revisar(await db.from("disposiciones").upsert({ apartado: llaveDeEspera(pagina, bloque), columnas: [] }, { onConflict: "owner_id,apartado" }));
      // disposiciones no avisa en tiempo real y bloques sí: guardarlo sin cambios hace que la web abierta lo muestre al tiro.
      await db.rpc("guardar_bloque", { p_bloque: bloque, p_nombre: null, p_para_que: null, p_codigo: null, p_manifiesto: null, p_pagina: null });
    },
    async esPagina(id) {
      const fila = revisar(await db.from("arbol").select("camino").eq("id", id).maybeSingle()) as any;
      const llaves = [...new Set([id, ...(fila?.camino ?? [])])].map((x) => "pagina:" + x);
      return (revisar(await db.from("disposiciones").select("apartado").in("apartado", llaves).limit(1)) ?? []).length > 0;
    },

    async listarTipos() {
      const filas = revisar(await db.from("tipos").select("owner_id, " + COLUMNAS_TIPO).order("orden")) ?? [];
      const porClave = new Map<string, any>();
      for (const { owner_id, ...t } of filas as any[]) {
        if (owner_id && owner_id !== usuario) continue; // tipos del dueño de un proyecto compartido: no son tuyos
        if (!porClave.has(t.clave) || owner_id) porClave.set(t.clave, t);
      }
      return [...porClave.values()] as Tipo[];
    },

    async tipoDeNodo(id) {
      const fila = revisar(await db.from("nodos").select("tipos!inner(clave)").eq("id", id).maybeSingle()) as any;
      return fila?.tipos?.clave ?? null;
    },

    // Un uuid se ordena como texto, así que «empieza con X» = está entre X000… y Xfff…, y usa el índice de la llave.
    async idsQueEmpiezanCon(prefijo) {
      const relleno = (c: string) => {
        const hex = (prefijo + c.repeat(32)).slice(0, 32);
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      };
      const filas = revisar(await db.from("nodos").select("id").gte("id", relleno("0")).lte("id", relleno("f")).limit(2)) ?? [];
      return filas.map((f: any) => f.id);
    },

    // ilike con % al comienzo trae "termina en"; luego se exige que calce un título entero (después de " / ").
    async idsConRuta(ruta) {
      const patron = "%" + ruta.replace(/[\\%_]/g, (c) => "\\" + c);
      const filas = revisar(await db.from("arbol").select("id, ruta").ilike("ruta", patron).limit(20)) ?? [];
      const fin = ruta.toLowerCase();
      return (filas as any[]).filter((f) => { const r = f.ruta.toLowerCase(); return r === fin || r.endsWith(" / " + fin); });
    },

    arbol,

    pedirArchivos,
    async fichasDeArchivos(nodos) {
      const filas: any[] = [];
      for (let desde = 0; desde < 20_000; desde += 1000) { // de a 1000, el máximo por respuesta
        let q = db.from("archivos_fichas").select("id, nodo_id, nombre, tipo, tamano, subido");
        if (nodos?.length === 1) q = q.eq("nodo_id", nodos[0]);
        const { data, error } = await q.order("subido", { ascending: false }).order("id").range(desde, desde + 999);
        if (error) { // sin el SQL 0056 no hay fichas, y lo demás sigue
          if (["PGRST205", "42P01"].includes(error.code)) return [];
          throw new Error(error.message);
        }
        filas.push(...(data ?? []));
        if ((data?.length ?? 0) < 1000) break;
      }
      const dentro = nodos && new Set(nodos); // muchos ids en un `in` alargan demasiado la URL
      return filas.filter((f) => !dentro || dentro.has(f.nodo_id));
    },

    async buscarNodos({ texto, tipo, estado, archivados = false, dentro, limite }) {
      const r = await db.rpc("buscar_nodos", { p_texto: texto ?? null, p_tipo: tipo ?? null, p_estado: estado ?? null,
        p_archivados: archivados, p_dentro: dentro ?? null, p_limite: limite });
      if (["PGRST202", "42883"].includes(r.error?.code ?? "")) return buscarSinOrden({ texto, tipo, estado, archivados, dentro, limite });
      const calzan = (revisar(r) ?? []) as { id: string; puntaje: number | null; faltan: string[]; total: number }[];
      if (!calzan.length) return { nodos: [], calces: new Map(), total: 0 };
      const porId = new Map(((revisar(await db.from("nodos").select(COLUMNAS).in("id", calzan.map((c) => c.id))) ?? []) as any[]).map((f) => [f.id, aNodo(f)]));
      return {
        nodos: await conRuta(calzan.map((c) => porId.get(c.id)).filter((n): n is Nodo => !!n)),
        calces: new Map(calzan.map(({ id, puntaje, faltan }) => [id, { puntaje, faltan }])),
        total: Number(calzan[0].total),
      };
    },

    // Aparte de COLUMNAS: sin el SQL 0062 las columnas no existen y todo lo demás tiene que seguir.
    async resumenes(ids) {
      const r = await db.rpc("resumenes_de", { p_ids: ids });
      if (["PGRST202", "42883"].includes(r.error?.code ?? "")) return null;
      return new Map(((revisar(r) ?? []) as (ResumenGuardado & { id: string })[]).map(({ id, ...x }) => [id, x]));
    },

    async leerNodos(ids) {
      // Un id mal escrito haría fallar la consulta entera: se saca, y sale como «No existe» solo ese.
      const validos = ids.filter((i) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(i));
      if (!validos.length) return [];
      return conRuta(((revisar(await db.from("nodos").select(COLUMNAS).in("id", validos)) ?? []) as any[]).map(aNodo));
    },

    async verNodo(id, profundidad) {
      const fila = revisar(await db.from("nodos").select(COLUMNAS).eq("id", id).maybeSingle());
      if (!fila) return null;
      const vecinos = revisar(await db.rpc("vecinos", { p_nodo: id, p_profundidad: profundidad })) as any[];
      const ids = (vecinos ?? []).map((v) => v.nodo_id);
      const nodos = ids.length ? revisar(await db.from("nodos").select(COLUMNAS).in("id", ids)) : [];
      const porId = new Map((nodos ?? []).map((n: any) => [n.id, aNodo(n)]));
      // Paso 283: las flechas vigentes del nodo (vecinos trae cada vecino una sola vez). Se cuentan como en la web:
      // sin las que apuntan a algo archivado.
      const flechas = revisar(
        await db.from("conexiones").select("origen_id, destino_id").is("valido_hasta", null).or(`origen_id.eq.${id},destino_id.eq.${id}`),
      ) as { origen_id: string; destino_id: string }[];
      const conexiones = (flechas ?? []).filter((c) => {
        const otro = porId.get(c.origen_id === id ? c.destino_id : c.origen_id);
        return otro && !otro.archivado;
      }).length;
      return {
        conexiones,
        nodo: (await conRuta([aNodo(fila)]))[0],
        vecinos: (vecinos ?? [])
          .filter((v) => porId.has(v.nodo_id))
          .map((v): Vecino => ({ nodo: porId.get(v.nodo_id)!, relacion: v.relacion, direccion: v.direccion, profundidad: v.profundidad })),
      };
    },

    async crearNodo({ tipo, ...datos }) {
      const tipo_id = await idDeTipo(tipo);
      return aNodo(revisar(await db.from("nodos").insert({ ...datos, tipo_id }).select(COLUMNAS).single()));
    },

    async actualizarNodo(id, { tipo, props, ...cambios }, reemplazar) {
      const base: Record<string, unknown> = tipo ? { ...cambios, tipo_id: await idDeTipo(tipo) } : { ...cambios };
      // Se parte de las props que ya tiene, para no perder las que no se mencionan.
      const mezclar = (actual: any) => {
        const juntas: Record<string, unknown> = { ...(actual?.props ?? {}), ...props };
        for (const k of Object.keys(juntas)) if (juntas[k] === null) delete juntas[k];
        return juntas;
      };
      if (reemplazar) {
        // Paso 219: leer, cambiar y guardar solo si `actualizado_en` sigue igual (un trigger lo mueve en cada UPDATE,
        // y comparar la fecha en vez del texto evita una URL enorme con notas largas). Si alguien lo tocó entremedio,
        // se vuelve a leer y a aplicar todo (contenido y props). Así no se pisa nada.
        for (let intento = 0; intento < 4; intento++) {
          const actual = revisar(await db.from("nodos").select("contenido, props, actualizado_en").eq("id", id).maybeSingle()) as any;
          if (!actual) throw new Error(`No existe el nodo ${id}`);
          const fila = { ...base, contenido: aplicarReemplazos(actual.contenido, reemplazar), ...(props ? { props: mezclar(actual) } : {}) };
          const filas = revisar(
            await db.from("nodos").update(fila).eq("id", id).eq("actualizado_en", actual.actualizado_en).select(COLUMNAS),
          ) as any[];
          if (filas?.length) return aNodo(filas[0]);
          // Ninguna fila cambió: o alguien lo editó (la fecha es otra) o no se puede editar (RLS: proyecto compartido de solo lectura).
          const ahora = revisar(await db.from("nodos").select("actualizado_en").eq("id", id).maybeSingle()) as any;
          if (!ahora) throw new Error(`No existe el nodo ${id}`);
          if (ahora.actualizado_en === actual.actualizado_en) throw new Error("Sin permiso para editar este nodo.");
        }
        throw new Error("El nodo cambió mientras lo editaba (cuatro intentos). Léelo de nuevo con ver_nodo y reintenta.");
      }
      const fila = { ...base };
      if (props) fila.props = mezclar(revisar(await db.from("nodos").select("props").eq("id", id).single()));
      return aNodo(revisar(await db.from("nodos").update(fila).eq("id", id).select(COLUMNAS).single()));
    },

    async borrarNodo(id) {
      const filas = revisar(await db.from("nodos").delete().eq("id", id).eq("archivado", true).select("id"));
      return (filas ?? []).length > 0;
    },

    async conectar(origen_id, relacion, destino_id) {
      // Si la conexión existía y se había quitado, vuelve a estar vigente.
      revisar(
        await db.from("conexiones").upsert({ origen_id, relacion, destino_id, valido_hasta: null }, {
          onConflict: "origen_id,relacion,destino_id",
        }),
      );
    },

    async desconectar(origen_id, relacion, destino_id) {
      let q = db.from("conexiones").update({ valido_hasta: new Date().toISOString() })
        .eq("origen_id", origen_id).eq("relacion", relacion).is("valido_hasta", null);
      if (destino_id) q = q.eq("destino_id", destino_id);
      return (revisar(await q.select("id")) ?? []).length;
    },

    async conFechaHasta(dia) {
      // Hasta el final de ese día en Chile (UTC-3 o -4): se pide un día de más y agenda() descarta lo que sobra.
      const tope = new Date(Date.parse(dia + "T00:00:00Z") + 2 * 86_400_000).toISOString();
      const filas = revisar(
        await db.from("nodos").select(COLUMNAS + ", asignado_a")
          .in("tipos.clave", ["tarea", "evento"])
          .eq("archivado", false)
          .lt("fecha", tope)
          .or("estado.is.null,estado.neq.Hecho") // los eventos no tienen estado
          .order("fecha"),
      );
      // Paso 156: de un proyecto compartido, solo lo que está asignado a ti (lo de los demás no es tu agenda).
      const tuyas = (filas ?? []).filter((f: any) => !f.compartido_en || f.asignado_a === usuario);
      return conRuta(tuyas.map(({ asignado_a: _a, ...f }: any) => aNodo(f)));
    },

    async anotarRegistro(r) {
      return revisar(await db.from("registros").insert(r).select("id, clase, fecha, titulo, valor, unidad, nodo_id, otro_id, props").single()) as Registro;
    },

    async registros({ clase, nodo_id, desde, hasta }) {
      let q = db.from("registros_legibles").select("id, fecha, clase, titulo, valor, unidad, nodo, otro, nodo_id, otro_id, props");
      if (clase) q = q.eq("clase", clase);
      if (nodo_id) q = q.or(`nodo_id.eq.${nodo_id},otro_id.eq.${nodo_id}`); // ej. una categoría está en "otro"
      if (desde) q = q.gte("fecha", desde);
      if (hasta) q = q.lt("fecha", new Date(new Date(hasta + "T00:00:00Z").getTime() + 86_400_000).toISOString()); // incluye ese día
      return (revisar(await q.order("fecha", { ascending: false }).limit(5000)) ?? []) as RegistroLegible[];
    },

    async editarRegistro(id, cambios) {
      return revisar(await db.from("registros").update(cambios).eq("id", id).select().single()) as Registro;
    },

    async borrarRegistro(id) {
      return (revisar(await db.from("registros").delete().eq("id", id).select("id")) ?? []).length > 0;
    },

    async historial({ nodo, desde, hasta, quien, conversacion, archivados = false, limite, liviano = false }) {
      let q = db.from("historial").select(liviano ? COLUMNAS_HISTORIAL.replace(", antes, despues", "") : COLUMNAS_HISTORIAL);
      if (!archivados) q = q.eq("archivado", false);
      if (nodo) q = q.or(`nodo_id.eq.${nodo},otro_id.eq.${nodo}`); // también sus conexiones y registros
      if (desde) q = q.gte("cuando", desde);
      if (hasta) q = q.lt("cuando", hasta);
      if (quien) q = q.eq("quien", quien);
      if (conversacion) q = q.eq("conversacion", conversacion);
      return (revisar(await q.order("id", { ascending: false }).limit(limite)) ?? []) as EntradaHistorial[];
    },

    async nombresQuien() {
      const filas = revisar(await db.from("historial_nombres").select("quien, nombre")) ?? [];
      return new Map((filas as any[]).map((f) => [f.quien, f.nombre]));
    },

    async rutas(ids) {
      const rutas = new Map<string, string>();
      // De a 100: muchos ids en un `in` alargan demasiado la URL.
      for (let i = 0; i < ids.length; i += 100) {
        const filas = revisar(await db.from("arbol").select("id, ruta").in("id", ids.slice(i, i + 100))) ?? [];
        for (const f of filas as any[]) rutas.set(f.id, f.ruta);
      }
      return rutas;
    },

    async nodosConArchivados(ids) {
      const filas: { id: string; titulo: string; padre_id: string | null }[] = [];
      for (let i = 0; i < ids.length; i += 100) {
        filas.push(...(revisar(await db.from("nodos").select("id, titulo, padre_id").in("id", ids.slice(i, i + 100))) ?? []) as typeof filas);
      }
      return filas;
    },

    async marcarAbierto(id) {
      revisar(await db.rpc("marcar_abierto", { nodo: id }));
    },

    ...(clienteConConversacion
      ? { conConversacion: (c: string) => crearRepositorio(clienteConConversacion(c), usuario) }
      : {}),

    async guardarTipo({ clave, ...cambios }) {
      const filas = revisar(await db.from("tipos").select("id, owner_id, " + COLUMNAS_TIPO).eq("clave", clave)) ?? [];
      // Paso 160: los tipos de todos (plantillas) no se personalizan por cuenta: así todas las cuentas los ven igual
      // (antes se creaba una copia propia, y esa copia se quedaba con una versión distinta).
      if (filas.some((t: any) => !t.owner_id))
        throw new Error(`'${clave}' es un tipo de todas las cuentas: no se cambia por cuenta, para que todas lo vean igual. Se cambia con un SQL para todos.`);
      const mio = filas.find((t: any) => t.owner_id === usuario);
      if (mio) return revisar(await db.from("tipos").update(cambios).eq("id", mio.id).select(COLUMNAS_TIPO).single()) as Tipo;
      if (!cambios.nombre) throw new Error(`El tipo '${clave}' es nuevo: falta su nombre.`);
      return revisar(await db.from("tipos").insert({ ...cambios, clave, owner_id: usuario }).select(COLUMNAS_TIPO).single()) as Tipo;
    },
  };
}
