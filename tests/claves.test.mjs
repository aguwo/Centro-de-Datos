// Paso 284 (C3): el detector de claves (web y agente dicen lo mismo), el aviso al pegar y los vencimientos.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../docs/js/claves.js";
import * as mcp from "../supabase/functions/mcp/claves.ts";
import { revisarCuadro } from "../docs/js/aviso-claves.js";
import { clavesPorVencer } from "../docs/js/claves-vencen.js";
import { sinClaves } from "../supabase/functions/mcp/servidor.ts";

// Armadas por partes: este archivo es público y no debe parecer una clave de verdad.
const GH = "ghp" + "_" + "A".repeat(10) + "b1".repeat(8);
const SK = "sk" + "-ant-" + "x9".repeat(12);
const JWT = ["eyJhbGciOiJIUzI1", "eyJzdWIiOiIxMjM0", "abcDEF123456_-"].join(".");
const SI = [
  `mi token ${GH} sirve`, `usa ${SK}`, `Authorization: Bearer abcdef1234567890`, `postgres://usuario:Sup3rSecreta@host/db`,
  `contraseña: Zorro_1234`, `password = "abc123XYZ789"`, `{"token": "q8Wz-77aaPPlm"}`, `AKIA` + "ABCDEFGHIJKLMNOP", JWT,
  `-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaA==\n-----END OPENSSH PRIVATE KEY-----`, `API key: 9f8e7d6c5b4a`,
];
const NO = [
  "contraseña: la guardo en Bitwarden", "clave: para el respaldo", "token: ver secretos/github-token", "password = <la de Bitwarden>",
  "El token vence el 30 de enero", "https://ejemplo.cl/clave", "sk-corto", "Bearer", "clave: Bitwarden", "contraseña: $VARIABLE_DE_ENTORNO1",
  "postgres://host/db", "", "Reunión con el profe a las 10",
];

test("reconoce lo que parece una clave", () => { for (const t of SI) assert.ok(web.tieneClave(t), t); });
test("no molesta con texto normal ni con «contraseña: la guardo en Bitwarden»", () => { for (const t of NO) assert.ok(!web.tieneClave(t), t); });
test("la web y el agente dicen lo mismo", () => {
  for (const t of [...SI, ...NO, `nota larga ${GH} y más texto\ncontraseña: Zorro_1234\notra línea`]) {
    assert.deepEqual(mcp.buscarClaves(t), web.buscarClaves(t), t);
    assert.equal(mcp.quitarClaves(t), web.quitarClaves(t), t);
  }
  assert.equal(mcp.pareceClave("Zorro_1234"), web.pareceClave("Zorro_1234"));
});
test("quitar deja la etiqueta y tapa solo el valor", () => {
  assert.equal(web.quitarClaves("contraseña: Zorro_1234\nfin"), "contraseña: [clave quitada]\nfin");
  assert.equal(web.quitarClaves(`usa ${GH} ya`), "usa [clave quitada] ya");
  assert.equal(web.quitarClaves("postgres://u:Sup3rSecreta@h/d"), "postgres://u:[clave quitada]@h/d");
  assert.equal(web.quitarClaves("Bearer abcdef1234567890"), "Bearer [clave quitada]");
  assert.ok(!web.tieneClave(web.quitarClaves(SI.join("\n"))));
});
test("el aviso de la web ofrece quitar y vuelve a guardar sin la clave", () => {
  const eventos = [];
  const campo = { value: `mi clave: Zorro_1234 ok`, isConnected: true, matches: () => true, closest: () => null, dispatchEvent: (e) => eventos.push(e.type) };
  let boton;
  assert.equal(revisarCuadro(campo, (t, a) => { boton = a; assert.match(t, /clave/); }), true);
  boton.hacer();
  assert.equal(campo.value, "mi clave: [clave quitada] ok");
  assert.deepEqual(eventos, ["input", "change"]);
  assert.equal(revisarCuadro(campo, () => assert.fail("ya no hay clave")), false);
  assert.equal(revisarCuadro({ ...campo, value: GH, closest: () => ({}) }, () => assert.fail("data-sin-claves")), false);
});
test("el agente no guarda claves y el error no repite el valor", () => {
  assert.throws(() => sinClaves({ titulo: "ok", contenido: `mi token ${GH}` }), (e) => /contenido/.test(e.message) && !e.message.includes(GH));
  assert.throws(() => sinClaves({ props: { nota: { dentro: "contraseña: Zorro_1234" } } }), /props\.nota\.dentro/);
  assert.throws(() => sinClaves({ reemplazar: ["bien", `usa ${SK}`] }), /reemplazar\[1\]/);
  assert.doesNotThrow(() => sinClaves({ titulo: "Clave de GitHub", contenido: "Vive en Bitwarden; vence el 30-ene", props: { donde_vive: "Bitwarden" } }));
});
test("nombres, fechas, versiones y rutas con etiqueta NO son claves (falsos positivos que bloquearían a Martita)", () => {
  for (const t of ["clave: 2026-12-30", "token: v0.13.42", "Clave: github-token", "token: secretos/github-token", "contraseña: id_cliente",
    "clave: supabase_service_role", "clave: tele-spotify", "secret: ver-bitwarden", "password: Bitwarden/Agustin", "clave: 1password.com",
    "API key: ver_ficha", "token = da39a3ee5e6b4b0d3255bfef95601890afd80709", "clave: 123e4567-e89b-12d3-a456-426614174000",
    "Basic configuration of the router", "Basic principles of design", "bearer authentication flow", "Token:\n2026-12-30-vence", "clave:\nZorro_1234"])
    assert.equal(web.tieneClave(t), false, t);
});
test("una clave con etiqueta se quita sin comerse la puntuación que la sigue", () => {
  assert.equal(web.quitarClaves("clave: Zorro_1234, y sigue"), "clave: [clave quitada], y sigue");
  assert.equal(web.quitarClaves("token: abcDEF123456."), "token: [clave quitada].");
  assert.equal(web.tieneClave("Authorization: Bearer abc123def456ghi"), true);
});
test("el agente revisa también estado, relación, conversación y el tipo entero, y no repite nombres de propiedad", () => {
  assert.throws(() => sinClaves({ estado: SK }), /estado/);
  assert.throws(() => sinClaves({ conectar_a: [{ relacion: SK, destino_id: "x" }] }), /conectar_a\[0\]\.relacion/);
  assert.throws(() => sinClaves({ props: { [SK]: "x" } }), (e) => !e.message.includes(SK));
});
test("las claves que vencen pronto: vencidas en rojo, las próximas 14 días, nada de lo demás", () => {
  const f = (id, titulo, fecha, extra = {}) => ({ id, titulo, fecha, tipos: { clave: "clave" }, ...extra });
  const nodos = [
    f("a", "GitHub", "2026-12-30T00:00:00+00:00"), f("b", "Supabase", "2026-12-20"), f("c", "Telegram", "2027-02-01"),
    f("d", "Hoy", "2026-12-21"), f("e", "Archivada", "2026-12-20", { archivado: true }), f("g", "Sin fecha", null),
    { id: "h", titulo: "Una tarea", fecha: "2026-12-20", tipos: { clave: "tarea" } }, f("i", "Mañana", "2026-12-22"),
  ];
  const r = clavesPorVencer(nodos, "2026-12-21");
  assert.deepEqual(r.map((x) => x.id), ["b", "d", "i", "a"]);
  assert.deepEqual(r.map((x) => x.tono), ["alerta", "alerta", "aviso", "aviso"]);
  assert.equal(r[0].texto, "Clave «Supabase» venció hace 1 día");
  assert.equal(r[1].texto, "Clave «Hoy» vence hoy");
  assert.equal(r[2].texto, "Clave «Mañana» vence en 1 día");
  assert.equal(r[3].texto, "Clave «GitHub» vence en 9 días");
});

// Paso 285: «Guardar en Claves» junto a «Quitar», y los vencimientos de la bóveda.
test("con la bóveda, el aviso ofrece dos botones y entrega el valor en memoria", () => {
  const campo = { value: `mi clave: Zorro_1234 ok`, isConnected: true, matches: () => true, closest: () => null, dispatchEvent: () => {} };
  let botones, entregado = null;
  assert.equal(revisarCuadro(campo, (t, a) => { botones = a; }, (valor, alGuardar) => { entregado = { valor, alGuardar }; }), true);
  assert.deepEqual(botones.map((b) => b.texto), ["Quitar", "Guardar en Claves"]);
  botones[1].hacer();
  assert.equal(entregado.valor, "Zorro_1234");
  assert.equal(campo.value, "mi clave: Zorro_1234 ok", "no se quita hasta que se guarde");
  entregado.alGuardar();
  assert.equal(campo.value, "mi clave: [clave quitada] ok");
});
test("con dos claves a la vez solo se ofrece quitar", () => {
  const campo = { value: `clave: Zorro_1234 y token: Lobo_98765`, isConnected: true, matches: () => true, closest: () => null, dispatchEvent: () => {} };
  let a;
  revisarCuadro(campo, (t, x) => { a = x; }, () => assert.fail("no debe ofrecer guardar"));
  assert.equal(Array.isArray(a), false);
  assert.equal(a.texto, "Quitar");
});
test("los avisos de vencimiento suman las claves de la bóveda (solo nombre y fecha)", async () => {
  const { clavesPorVencer } = await import("../docs/js/claves-vencen.js");
  const r = clavesPorVencer([], "2026-12-21", 14, [{ id: "b1", nombre: "API de Stripe", vence: "2026-12-30" }, { id: "b2", nombre: "Lejana", vence: "2027-06-01" }, { id: "b3", nombre: "Sin fecha", vence: null }]);
  assert.equal(r.length, 1);
  assert.equal(r[0].boveda, true);
  assert.match(r[0].texto, /API de Stripe.*vence en 9 días/);
});
