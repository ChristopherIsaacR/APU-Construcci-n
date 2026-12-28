// Carga un presupuesto agrupado por partidas con subtotales, IVA y total. Lo usan la pantalla y la versión para imprimir.
import { cache } from "react";
import type { ctx } from "./org";
import { copiaEntregada, type Entrega } from "./entrega";
import { todas } from "./explosion";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

// clave y descripcion: las del cliente si vino de un catálogo; si no, las de la matriz. matriz: siempre la clave propia (falta en entregas anteriores a la 0009)
export type Concepto = { matriz?: string; id: string; apu_id: string; partida_id: string | null; clave: string; descripcion: string; unidad: string; cantidad: number; pu: number; importe: number };
export type Grupo = { id: string | null; nombre: string; orden: number; conceptos: Concepto[]; subtotal: number };
export type Proyecto = { id: string; nombre: string; cliente: string | null; ubicacion: string | null; fecha: string; iva_pct: number; notas: string | null; created_at: string };

const r2 = (n: number) => Math.round(n * 100) / 100;

type Presupuesto = Awaited<ReturnType<typeof calcularPresupuesto>>;
// Los pasos de la obra y la pantalla lo piden a la vez: se consulta una sola vez.
// Si ya se entregó, devuelve la copia guardada ese día; si no, lo calcula con los precios de hoy
export const cargarPresupuesto = cache(async (sb: SB, id: string): Promise<(NonNullable<Presupuesto> & { entrega: Entrega | null }) | null> => {
  const e = await copiaEntregada<NonNullable<Presupuesto>>(sb, id, "presupuesto");
  if (e) return { ...e.copia, entrega: e.entrega };
  const p = await calcularPresupuesto(sb, id);
  return p && { ...p, entrega: null };
});

export async function calcularPresupuesto(sb: SB, id: string) {
  const { data: p } = await sb.from("projects").select("*").eq("id", id).maybeSingle();
  if (!p) return null;
  // "*": así la página abre aunque falte correr la migración 0009
  const [items, imp, { data: parts, error: err }] = await Promise.all([
    todas<{ id: string; apu_id: string; cantidad: number; partida_id: string | null; orden: number; clave_cliente?: string | null; descripcion_cliente?: string | null; apus: unknown }>((a, b) => sb.from("budget_items").select("*,apus(clave,descripcion,unidad)").eq("project_id", id).order("orden").order("id").range(a, b)),
    todas<{ id: string; pu: number; importe: number }>((a, b) => sb.from("presupuesto_importes").select("id,pu,importe").eq("project_id", id).order("id").range(a, b)),
    sb.from("partidas").select("id,nombre,orden").eq("project_id", id).order("orden").order("nombre"),
  ]);
  if (err) throw new Error(err.message);
  const precio = new Map(imp.map(x => [x.id, x]));
  const conceptos: Concepto[] = items.map(i => {
    const a = i.apus as unknown as { clave: string; descripcion: string; unidad: string } | null;
    const v = precio.get(i.id);
    return { id: i.id, apu_id: i.apu_id, partida_id: i.partida_id, matriz: a?.clave, clave: i.clave_cliente ?? a?.clave ?? "—", descripcion: i.descripcion_cliente ?? a?.descripcion ?? "Matriz no disponible", unidad: a?.unidad ?? "—",
      cantidad: Number(i.cantidad), pu: Number(v?.pu ?? 0), importe: Number(v?.importe ?? 0), orden: i.orden || Infinity };
    // Los de un catálogo importado conservan su orden; los agregados a mano van después, por clave
  }).sort((x, y) => (x.orden === y.orden ? 0 : x.orden - y.orden) || x.clave.localeCompare(y.clave, "es", { numeric: true })).map(({ orden: _, ...c }) => c);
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
