// Explosión de insumos: todo lo que necesita una obra, sumando los insumos de cada concepto × su cantidad.
// Las cuadrillas y los básicos se desglosan hasta llegar a insumos (cemento, arena, oficial…), con las mismas reglas que apu_costo_directo().
import type { ctx } from "./org";
import type { Proyecto } from "./presupuesto";
import { copiaEntregada, type Entrega } from "./entrega";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

export type Insumo = { id: string; clave: string; descripcion: string; unidad: string; tipo: string; precio: number }; // precio: mano de obra ya con FSR
export type Matriz = { clave: string; descripcion?: string; unidad?: string; tipo: string; herramienta_pct: number; seguridad_pct: number; lineas: { cantidad: number; ins?: Insumo; sub?: string }[] };
export type Renglon = Insumo & { cantidad: number; importe: number; pct: number };
type Unitario = { ins: Map<string, number>; herr: number; seg: number; cd: number };

// Lo que lleva UNA unidad de cada matriz, ya desglosada. `catalogo` se va llenando con los insumos que aparecen.
export function desglosador(matrices: Map<string, Matriz>) {
  const catalogo = new Map<string, Insumo>(), hechas = new Map<string, Unitario>();
  const unitario = (id: string, camino: string[] = []): Unitario => {
    const lista = hechas.get(id);
    if (lista) return lista;
    const m = matrices.get(id), u: Unitario = { ins: new Map(), herr: 0, seg: 0, cd: 0 };
    if (!m || camino.includes(id)) return u; // la base de datos ya impide ciclos; esto solo evita colgarse
    let mo = 0;
    for (const l of m.lineas) {
      if (l.ins) {
        catalogo.set(l.ins.id, l.ins);
        u.ins.set(l.ins.id, (u.ins.get(l.ins.id) ?? 0) + l.cantidad);
        u.cd += l.cantidad * l.ins.precio;
        if (l.ins.tipo === "mano_obra") mo += l.cantidad * l.ins.precio;
      } else if (l.sub) {
        const s = unitario(l.sub, [...camino, id]);
        s.ins.forEach((c, k) => u.ins.set(k, (u.ins.get(k) ?? 0) + c * l.cantidad));
        u.herr += s.herr * l.cantidad; u.seg += s.seg * l.cantidad; u.cd += s.cd * l.cantidad;
        if (matrices.get(l.sub)?.tipo === "cuadrilla") mo += s.cd * l.cantidad;
      }
    }
    const herr = mo * m.herramienta_pct / 100, seg = mo * m.seguridad_pct / 100;
    u.herr += herr; u.seg += seg; u.cd += herr + seg;
    hechas.set(id, u);
    return u;
  };
  return { catalogo, unitario };
}

export function explosionar(items: { apu_id: string; cantidad: number }[], matrices: Map<string, Matriz>) {
  const { catalogo, unitario } = desglosador(matrices);
  const cant = new Map<string, number>();
  let herr = 0, seg = 0;
  for (const it of items) {
    const u = unitario(it.apu_id);
    u.ins.forEach((c, k) => cant.set(k, (cant.get(k) ?? 0) + c * it.cantidad));
    herr += u.herr * it.cantidad; seg += u.seg * it.cantidad;
  }
  const base = [...cant].filter(([, c]) => c > 0).map(([k, c]) => ({ ...catalogo.get(k)!, cantidad: c, importe: c * catalogo.get(k)!.precio }));
  const total = base.reduce((s, r) => s + r.importe, 0) + herr + seg;
  // De mayor a menor importe: arriba queda lo que más pesa en la obra
  const renglones: Renglon[] = base.map(r => ({ ...r, pct: total ? r.importe / total * 100 : 0 })).sort((a, b) => b.importe - a.importe || a.clave.localeCompare(b.clave, "es", { numeric: true }));
  return { renglones, herr, seg, total };
}

// Trae todos los renglones aunque pasen del máximo de 1000 por consulta
export async function todas<T>(pagina: (de: number, a: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const r: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await pagina(de, de + 999);
    if (error) throw new Error(error.message);
    const d = (data ?? []) as T[];
    r.push(...d);
    if (d.length < 1000) return r;
  }
}

type Explosion = Awaited<ReturnType<typeof calcularExplosion>>;
// Si el presupuesto ya se entregó, devuelve la explosión guardada ese día; si no, la calcula con los precios de hoy
export async function cargarExplosion(sb: SB, id: string): Promise<(NonNullable<Explosion> & { entrega: Entrega | null }) | null> {
  const e = await copiaEntregada<NonNullable<Explosion>>(sb, id, "explosion");
  if (e) return { ...e.copia, entrega: e.entrega };
  const x = await calcularExplosion(sb, id);
  return x && { ...x, entrega: null };
}

// Los conceptos de una obra y las matrices que usan, con todo lo que tengan dentro
export async function leerMatrices(sb: SB, id: string) {
  const { data: p, error } = await sb.from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!p) return null;
  const items = (await todas<{ id: string; apu_id: string; cantidad: number; importe: number }>((a, b) => sb.from("presupuesto_importes").select("id,apu_id,cantidad,importe").eq("project_id", id).order("id").range(a, b)))
    .map(i => ({ id: i.id, apu_id: i.apu_id, cantidad: Number(i.cantidad), importe: Number(i.importe) }));

  // Baja nivel por nivel: conceptos → básicos y cuadrillas → lo que tengan dentro
  const matrices = new Map<string, Matriz>();
  let faltan = [...new Set(items.map(i => i.apu_id))];
  while (faltan.length) {
    const lotes = Array.from({ length: Math.ceil(faltan.length / 100) }, (_, k) => faltan.slice(k * 100, k * 100 + 100));
    const res = await Promise.all(lotes.map(async ids => {
      const [{ data: as, error: e }, ls] = await Promise.all([
        sb.from("apus").select("id,clave,descripcion,unidad,tipo,herramienta_pct,seguridad_pct").in("id", ids),
        todas<any>((a, b) => sb.from("apu_lines").select("id,apu_id,cantidad,sub_apu_id,ins:insumos(id,clave,descripcion,unidad,tipo,precio,fsr)").in("apu_id", ids).order("id").range(a, b))]);
      if (e) throw new Error(e.message);
      return { as: as ?? [], ls };
    }));
    for (const { as, ls } of res) {
      for (const a of as) matrices.set(a.id, { clave: a.clave, descripcion: a.descripcion, unidad: a.unidad, tipo: a.tipo, herramienta_pct: Number(a.herramienta_pct), seguridad_pct: Number(a.seguridad_pct), lineas: [] });
      for (const l of ls) matrices.get(l.apu_id)?.lineas.push({ cantidad: Number(l.cantidad), sub: l.sub_apu_id ?? undefined,
        ins: l.ins ? { id: l.ins.id, clave: l.ins.clave, descripcion: l.ins.descripcion, unidad: l.ins.unidad, tipo: l.ins.tipo, precio: Number(l.ins.precio) * (l.ins.tipo === "mano_obra" ? Number(l.ins.fsr ?? 1) : 1) } : undefined });
    }
    const pedidas = new Set(faltan);
    faltan = [...new Set(res.flatMap(r => r.ls.map(l => l.sub_apu_id as string | null)).filter((s): s is string => !!s && !matrices.has(s) && !pedidas.has(s)))];
  }
  return { proyecto: p as Proyecto, items, matrices };
}

export async function calcularExplosion(sb: SB, id: string) {
  const x = await leerMatrices(sb, id);
  if (!x) return null;
  const { proyecto, items, matrices } = x;
  const vacias = [...matrices.values()].filter(m => !m.lineas.length).map(m => m.clave).sort();
  return { proyecto, conceptos: items.length, vacias, venta: items.reduce((s, i) => s + i.importe, 0), ...explosionar(items, matrices) };
}

// Cantidad legible: 2 decimales, o 4 si es menor a 1 (0.0125)
export const cantidadMx = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: v >= 1 ? 2 : 4 });
// Lo que se cobra como % de la mano de obra: no son insumos, pero suman al costo directo
export const cargos = (e: { herr: number; seg: number }) => ([["Herramienta menor", e.herr], ["Equipo de seguridad", e.seg]] as const).filter(([, v]) => v > 0);
