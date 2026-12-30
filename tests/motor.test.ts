import { test } from "node:test";
import assert from "node:assert/strict";
import { planImportacion, type MatrizArchivo } from "../src/lib/planImportacion";
import { explosionar, type Matriz } from "../src/lib/explosion";
import { valoresDe, anioSugerido } from "../src/lib/fsr";
import { elegir, fechaISO } from "../src/lib/proveedores";

const m = (clave: string, tipo: string, ...claves: string[]): MatrizArchivo =>
  ({ clave, tipo, descripcion: clave, unidad: "m2", fallas: [], lineas: claves.map((c, i) => ({ clave: c, cantidad: 1, fila: i + 2 })) });

test("una clave inexistente descarta la matriz completa", () => {
  const r = planImportacion([m("MURO", "concepto", "BLOCK", "NO-HAY")], new Set(["BLOCK"]), new Map());
  assert.equal(r.listas.length, 0);
});
test("un básico con error arrastra a quien lo usa, pero no a las demás", () => {
  const r = planImportacion([m("MURO", "concepto", "MORTERO"), m("MORTERO", "basico", "NO-HAY"), m("LIMPIA", "concepto", "BLOCK")], new Set(["BLOCK"]), new Map());
  assert.deepEqual(r.listas.map(x => x.clave), ["LIMPIA"]);
});
test("un básico que ya existe sigue sirviendo aunque el del archivo falle", () => {
  const r = planImportacion([m("MURO", "concepto", "MORTERO"), m("MORTERO", "basico", "NO-HAY")], new Set(), new Map([["MORTERO", "basico"]]));
  assert.deepEqual(r.listas.map(x => x.clave), ["MURO"]);
});
test("no cambia el tipo de una matriz existente", () => {
  assert.equal(planImportacion([m("X", "concepto")], new Set(), new Map([["X", "basico"]])).listas.length, 0);
});
test("herramienta menor se calcula sobre la cuadrilla", () => {
  const oficial = { id: "o", clave: "OF", descripcion: "Oficial", unidad: "jor", tipo: "mano_obra", precio: 600 };
  const mats = new Map<string, Matriz>([
    ["c", { clave: "CUA", tipo: "cuadrilla", herramienta_pct: 0, seguridad_pct: 0, lineas: [{ cantidad: 1, ins: oficial }] }],
    ["a", { clave: "MURO", tipo: "concepto", herramienta_pct: 3, seguridad_pct: 0, lineas: [{ cantidad: 0.1, sub: "c" }] }]]);
  const r = explosionar([{ apu_id: "a", cantidad: 10 }], mats);
  assert.equal(Math.round(r.herr * 100) / 100, 18);
  assert.equal(Math.round(r.total * 100) / 100, 618);
});
test("salarios 2027 y cotización de diciembre", () => {
  assert.equal(valoresDe(2027, "general").salario_minimo, 348.12);
  assert.equal(anioSugerido(new Date(2026, 11, 24)), 2027);
});
test("proveedores: elige la vigente más barata y convierte unidades", () => {
  const c = { insumo_id: "a", factor: 1, referencia: "F", proveedor: "P", cotizado_el: "2026-12-01", precio: 8 };
  const [r] = elegir([c, { ...c, precio: 7000, factor: 0.001 }, { ...c, precio: 1, cotizado_el: "2025-01-01" }], new Date("2026-12-24"));
  assert.equal(r.precio, 7);
  assert.equal(fechaISO("05/12/2026"), "2026-12-05");
  assert.equal(fechaISO("31/02/2026"), "");
});