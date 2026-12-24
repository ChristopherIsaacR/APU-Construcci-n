// Lee las estimaciones de una obra junto con su presupuesto entregado, que es el que trae los precios con los que se cobra.
import type { ctx } from "./org";
import { cargarPresupuesto } from "./presupuesto";
import type { Estimacion } from "./estimaciones";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

export async function cargarEstimaciones(sb: SB, id: string) {
  const [p, { data, error }] = await Promise.all([cargarPresupuesto(sb, id),
    sb.from("estimaciones").select("id,numero,de,a,cantidades,generadores,condiciones,version,pagada_at").eq("project_id", id).order("numero").limit(1000)]);
  return p && { p, lista: (data ?? []) as Estimacion[], error };
}
