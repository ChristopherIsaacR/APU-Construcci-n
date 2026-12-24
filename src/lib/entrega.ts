// Presupuestos entregados: la copia guardada el día que se entregó. Mientras esté vigente, pantallas y PDF usan esa copia y no los precios de hoy.
import type { ctx } from "./org";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];
export type Entrega = { id: string; created_at: string; total: number };

export const faltaMigracion = (e: { code?: string; message: string }) => e.code === "PGRST205" || e.code === "42P01" || /could not find the (table|function)/i.test(e.message);

export async function copiaEntregada<T>(sb: SB, id: string, parte: "presupuesto" | "explosion"): Promise<{ entrega: Entrega; copia: T } | null> {
  const { data, error } = await sb.from("entregas").select(`id,created_at,total,copia:datos->${parte}`).eq("project_id", id).is("reabierto_at", null).maybeSingle();
  // Cualquier otro error se muestra: es peor enseñar precios de hoy como si fueran los entregados
  if (error) { if (faltaMigracion(error)) return null; throw new Error(error.message); }
  const d = data as unknown as { id: string; created_at: string; total: number; copia: T } | null;
  return d && { entrega: { id: d.id, created_at: d.created_at, total: Number(d.total) }, copia: d.copia };
}
export const fechaEntrega = (f: string) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
