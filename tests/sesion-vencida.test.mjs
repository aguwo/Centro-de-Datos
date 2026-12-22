// Paso 288: si la base dice «JWT expired», la web renueva la sesión y repite la consulta una sola vez.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conSesionRenovada, SESION_VENCIDA, SIN_RENOVAR } from "../docs/js/sesion-vencida.js";

const token = (sub, n) => `x.${Buffer.from(JSON.stringify({ sub, n })).toString("base64url")}.x`;
const VIEJO = token("ana", 1), NUEVO = token("ana", 2);
const json = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status });
const VENCIDA = { code: "PGRST303", message: "JWT expired" };
const init = (t = VIEJO) => ({ method: "POST", body: '{"titulo":"hola"}', headers: new Headers({ Authorization: `Bearer ${t}`, apikey: "k" }) });

// Una base que solo acepta los tokens de «validos», y un auth de mentira que cuenta cuántas veces se renueva.
function armar({ validos = [NUEVO], guardado = VIEJO, renovada = { data: { session: { access_token: NUEVO } } }, rechazo = json.bind(null, 401, VENCIDA) } = {}) {
  const pedidos = [], cuenta = { renovadas: 0, salidas: [] };
  const pedir = async (url, i) => {
    const t = i.headers.get("Authorization").slice(7);
    pedidos.push({ url, t, method: i.method, body: i.body, apikey: i.headers.get("apikey") });
    return validos.includes(t) ? json(200, { ok: true }) : rechazo();
  };
  const auth = {
    signOut: async (o) => { cuenta.salidas.push(o); guardado = null; },
    getSession: async () => ({ data: { session: guardado && { access_token: guardado } } }),
    refreshSession: async () => {
      cuenta.renovadas++;
      await new Promise((r) => setTimeout(r, 5));
      if (renovada instanceof Error) throw renovada;
      if (renovada.data.session) guardado = renovada.data.session.access_token;
      return renovada;
    },
  };
  return { f: conSesionRenovada(pedir, () => auth), pedidos, cuenta };
}

test("vencida: renueva y repite la misma consulta con el token nuevo", async () => {
  const { f, pedidos, cuenta } = armar();
  assert.equal((await f("/nodos", init())).status, 200);
  assert.equal(cuenta.renovadas, 1);
  const { t: _a, ...antes } = pedidos[0], { t: _b, ...despues } = pedidos[1];
  assert.deepEqual(antes, despues);
  assert.equal(pedidos[1].t, NUEVO);
});

test("nueve consultas vencidas a la vez renuevan una sola vez", async () => {
  const { f, pedidos, cuenta } = armar();
  const rs = await Promise.all(Array.from({ length: 9 }, () => f("/nodos", init())));
  assert.ok(rs.every((r) => r.status === 200));
  assert.equal(cuenta.renovadas, 1);
  assert.equal(pedidos.length, 18);
});

test("si otra pestaña ya la renovó, usa esa sin renovar de nuevo", async () => {
  const { f, cuenta } = armar({ guardado: NUEVO });
  assert.equal((await f("/nodos", init())).status, 200);
  assert.equal(cuenta.renovadas, 0);
});

test("lo que sale bien y los demás errores pasan tal cual, sin repetir", async () => {
  const bien = armar();
  assert.equal((await bien.f("/nodos", init(NUEVO))).status, 200);
  assert.equal(bien.pedidos.length, 1);
  for (const rechazo of [() => json(401, { message: "permission denied" }), () => json(403, VENCIDA), () => new Response("no es json", { status: 401 })]) {
    const { f, pedidos, cuenta } = armar({ rechazo });
    const esperado = await rechazo().text();
    assert.equal(await (await f("/nodos", init())).text(), esperado);
    assert.equal(pedidos.length, 1);
    assert.equal(cuenta.renovadas, 0);
  }
});

test("si no se puede renovar, el mensaje se entiende y no se repite", async () => {
  const caso = async (renovada, salidas) => {
    const { f, pedidos, cuenta } = armar({ renovada });
    const r = await f("/nodos", init());
    assert.equal(r.status, 401);
    assert.equal(pedidos.length, 1);
    assert.deepEqual(cuenta.salidas, salidas);
    return (await r.json()).message;
  };
  assert.equal(await caso({ data: { session: null }, error: { status: 400 } }, [{ scope: "local" }]), SESION_VENCIDA, "rechazada: sale solo aquí");
  for (const status of [0, 429, 503]) assert.equal(await caso({ data: { session: null }, error: { status } }, []), SIN_RENOVAR);
  assert.equal(await caso(new Error("se cayó"), []), SIN_RENOVAR);
});

test("si la librería ya cerró la sesión, dice que venció aunque el error sea otro", async () => {
  const { f, cuenta } = armar({ guardado: null, renovada: { data: { session: null }, error: { status: 500 } } });
  assert.equal((await (await f("/nodos", init())).json()).message, SESION_VENCIDA);
  assert.deepEqual(cuenta.salidas, []);
});

test("si con el token nuevo sigue vencida, no da vueltas", async () => {
  const { f, pedidos } = armar({ validos: [] });
  assert.equal((await (await f("/nodos", init())).json()).message, SIN_RENOVAR);
  assert.equal(pedidos.length, 2);
});

test("si mientras tanto entró otra cuenta, no se repite con la suya", async () => {
  const { f, pedidos } = armar({ guardado: token("beto", 1), validos: [token("beto", 1)] });
  assert.equal((await f("/nodos", init())).status, 401);
  assert.equal(pedidos.length, 1);
});
