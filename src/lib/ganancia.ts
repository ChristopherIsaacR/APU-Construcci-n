import type { ctx } from "./org";
import { todas } from "./explosion";
// Trabajos de la obra con utilidad en 0 %: se cobrarían a lo que cuestan
export async function sinGanancia(sb: Awaited<ReturnType<typeof ctx>>["sb"], obra: string) {
  const filas = await todas<{ apu_id: string }>((a, b) => sb.from("budget_items").select("id,apu_id,apus!inner(utilidad_pct)").eq("project_id", obra).eq("apus.utilidad_pct", 0).order("id").range(a, b));
  return new Set(filas.map(f => f.apu_id));
}
