// Carga un presupuesto agrupado por partidas con subtotales, IVA y total. Lo usan la pantalla y la versión para imprimir.
import type { ctx } from "./org";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

export type Concepto = { id: string; apu_id: string; partida_id: string | null; clave: string; descripcion: string; unidad: string; cantidad: number; pu: number; importe: number };
export type Grupo = { id: string | null; nombre: string; orden: number; conceptos: Concepto[]; subtotal: number };
export type Proyecto = { id: string; nombre: string; cliente: string | null; ubicacion: string | null; fecha: string; iva_pct: number; notas: string | null; created_at: string };

const r2 = (n: number) => Math.round(n * 100) / 100;

export async function cargarPresupuesto(sb: SB, id: string) {
  const { data: p } = await sb.from("projects").select("*").eq("id", id).maybeSingle();
  if (!p) return null;
  const [{ data: items, error: e1 }, { data: imp, error: e2 }, { data: parts, error: e3 }] = await Promise.all([
    sb.from("budget_items").select("id,apu_id,cantidad,partida_id,orden,apus(clave,descripcion,unidad)").eq("project_id", id).order("orden"),
    sb.from("presupuesto_importes").select("id,pu,importe").eq("project_id", id),
    sb.from("partidas").select("id,nombre,orden").eq("project_id", id).order("orden").order("nombre"),
  ]);
  const err = e1 ?? e2 ?? e3;
  if (err) throw new Error(err.message);
  const precio = new Map((imp ?? []).map(x => [x.id, x]));
  const conceptos: Concepto[] = (items ?? []).map(i => {
    const a = i.apus as unknown as { clave: string; descripcion: string; unidad: string } | null;
    const v = precio.get(i.id);
    return { id: i.id, apu_id: i.apu_id, partida_id: i.partida_id, clave: a?.clave ?? "—", descripcion: a?.descripcion ?? "Matriz no disponible", unidad: a?.unidad ?? "—",
      cantidad: Number(i.cantidad), pu: Number(v?.pu ?? 0), importe: Number(v?.importe ?? 0) };
  }).sort((x, y) => x.clave.localeCompare(y.clave, "es", { numeric: true }));
  const ids = new Set((parts ?? []).map(x => x.id));
  const grupo = (gid: string | null, nombre: string, orden: number): Grupo => {
    const cs = conceptos.filter(c => (gid ? c.partida_id === gid : !c.partida_id || !ids.has(c.partida_id)));
    return { id: gid, nombre, orden, conceptos: cs, subtotal: r2(cs.reduce((s, c) => s + c.importe, 0)) };
  };
  const grupos = (parts ?? []).map(x => grupo(x.id, x.nombre, x.orden));
  const sin = grupo(null, parts?.length ? "Sin partida" : "Conceptos", 9999);
  if (sin.conceptos.length) grupos.push(sin);
  const subtotal = r2(grupos.reduce((s, g) => s + g.subtotal, 0));
  const iva = r2(subtotal * Number(p.iva_pct ?? 16) / 100);
  return { proyecto: p as Proyecto, grupos, partidas: parts ?? [], conceptos, subtotal, iva, total: r2(subtotal + iva) };
}
