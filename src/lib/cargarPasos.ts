import { cache } from "react";
import type { ctx } from "./org";
import { pasosDe } from "./pasos";
import { cargarPresupuesto } from "./presupuesto";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

// En qué paso va una obra. Una consulta que falle solo deja ese paso como pendiente.
export const cargarPasos = cache(async (sb: SB, id: string, edita: boolean) => {
  const [p, ind, prog, { data: est }] = await Promise.all([cargarPresupuesto(sb, id),
    sb.from("indirectos_calculos").select("id", { count: "exact", head: true }).eq("project_id", id).gt("n", 0).is("deshecho_at", null),
    sb.from("programas").select("project_id", { count: "exact", head: true }).eq("project_id", id),
    sb.from("estimaciones").select("importe,pagada_at").eq("project_id", id)]);
  if (!p) return null;
  const ejecutado = (est ?? []).reduce((s, e) => s + Number(e.importe), 0);
  return { p, pasos: pasosDe({ conceptos: p.conceptos.length, sinPrecio: new Set(p.conceptos.filter(c => !(c.pu > 0)).map(c => c.apu_id)).size, indirectos: !!ind.count, programa: !!prog.count, entregado: !!p.entrega,
    estimaciones: est?.length ?? 0, estimada: !!est?.length && ejecutado >= p.subtotal - 1, pagada: !!est?.length && est.every(e => e.pagada_at), edita }) };
});
