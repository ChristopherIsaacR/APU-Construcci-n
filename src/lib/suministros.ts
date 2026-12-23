// Programas de materiales, mano de obra y maquinaria: cuánto se necesita de cada insumo en cada periodo, a costo directo
// (art. 45, apartado A, fracción XI del Reglamento de la LOPSRM). Junta la explosión de insumos con las fechas del programa de obra.
import type { ctx } from "./org";
import { cargarExplosion, desglosador, leerMatrices, type Insumo, type Matriz } from "./explosion";
import { cargarPresupuesto } from "./presupuesto";
import { calcularPrograma, type DatosPrograma, type Tramo } from "./programa";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

export type FilaSuministro = Insumo & { cantidad: number; importe: number; cantidades: number[]; importes: number[] };
type Base = { renglones: (Insumo & { cantidad: number; importe: number })[]; herr: number; seg: number };
const red = (n: number, d: number) => { const f = 10 ** d; return Math.round((n + Number.EPSILON * Math.sign(n)) * f) / f; };
// Reparte un total redondeando el acumulado: así los periodos suman exactamente lo que dice el total
const reparte = (total: number, partes: number[], d: number) => { let ac = 0, antes = 0; return partes.map(p => { ac += p; const x = red(total * ac, d), m = red(x - antes, d); antes = x; return m; }); };
const suma = (filas: number[][], n: number) => Array.from({ length: n }, (_, i) => red(filas.reduce((s, f) => s + f[i], 0), 2));

// base: la explosión de la obra (la del día que se entregó, si ya se entregó). Las matrices solo dicen en qué concepto, y por lo tanto cuándo, se usa cada insumo.
export function calcularSuministros(base: Base, items: { id: string; apu_id: string; cantidad: number }[], matrices: Map<string, Matriz>, partes: Map<string, number[]>, n: number) {
  const { unitario } = desglosador(matrices), nuevo = () => ({ total: 0, por: new Array<number>(n).fill(0) });
  const uso = new Map<string, ReturnType<typeof nuevo>>(), herr = nuevo(), seg = nuevo(), obra = nuevo();
  const mete = (x: ReturnType<typeof nuevo>, v: number, ps: number[] | undefined) => { x.total += v; ps?.forEach((p, i) => { if (p) x.por[i] += v * p; }); };
  for (const it of items) {
    const u = unitario(it.apu_id), ps = partes.get(it.id);
    u.ins.forEach((c, k) => { let x = uso.get(k); if (!x) uso.set(k, x = nuevo()); mete(x, c * it.cantidad, ps); });
    mete(herr, u.herr * it.cantidad, ps); mete(seg, u.seg * it.cantidad, ps); mete(obra, u.cd * it.cantidad, ps);
  }
  const fraccion = (x: ReturnType<typeof nuevo> | undefined) => { const y = x?.total ? x : obra; return y.por.map(v => y.total ? v / y.total : 0); };
  let cambiaron = false; // alguna matriz se editó después de entregar: el total es el entregado, pero su reparto es aproximado
  const filas = base.renglones.map((r): FilaSuministro => {
    const x = uso.get(r.id), f = fraccion(x), d = r.cantidad >= 1 ? 2 : 4;
    if (!x || Math.abs(x.total - r.cantidad) > 1e-6 * Math.max(1, r.cantidad)) cambiaron = true;
    return { ...r, cantidad: red(r.cantidad, d), importe: red(r.importe, 2), cantidades: reparte(r.cantidad, f, d), importes: reparte(r.importe, f, 2) };
  });
  const cargos = ([["Herramienta menor", base.herr, herr], ["Equipo de seguridad", base.seg, seg]] as const).filter(([, v]) => v > 0).map(([nombre, v, x]) => ({ nombre, importe: red(v, 2), importes: reparte(v, fraccion(x), 2) }));
  const rubro = (tipo: string) => { const fs = filas.filter(f => f.tipo === tipo); return { filas: fs, importe: suma(fs.map(f => [f.importe]), 1)[0], importes: suma(fs.map(f => f.importes), n) }; };
  const todo = [...filas, ...cargos];
  return { filas, cargos, rubro, total: suma(todo.map(f => [f.importe]), 1)[0], totales: suma(todo.map(f => f.importes), n), cambiaron };
}
export type Suministros = ReturnType<typeof calcularSuministros>;

// null: no existe la obra. sin: qué falta para poder calcularlo.
export async function cargarSuministros(sb: SB, id: string) {
  const [p, e, m, { data, error }] = await Promise.all([cargarPresupuesto(sb, id), cargarExplosion(sb, id), leerMatrices(sb, id), sb.from("programas").select("datos").eq("project_id", id).maybeSingle()]);
  if (!p || !e || !m) return null;
  if (error) console.error("[Suministros] programa:", error.message);
  const base = { proyecto: p.proyecto, entrega: p.entrega, vacias: e.vacias };
  if (!e.renglones.length) return { ...base, sin: "insumos" as const };
  const prog = data && calcularPrograma(p.grupos, data.datos as DatosPrograma);
  if (!prog?.periodos.length) return { ...base, sin: "programa" as const };
  const partes = new Map(prog.grupos.flatMap(g => g.filas).filter(f => f.de !== undefined).map(f => [f.id, f.partes]));
  return { ...base, sin: null, periodos: prog.periodos as Tramo[], de: prog.de!, a: prog.a!, sinFecha: prog.grupos.flatMap(g => g.filas).filter(f => f.de === undefined).map(f => f.clave), s: calcularSuministros(e, m.items, m.matrices, partes, prog.periodos.length) };
}
