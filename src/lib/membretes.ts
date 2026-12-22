// Hojas membretadas (Rocal, JD…). Los datos viven en la tabla `membretes`, no en el código: el repositorio es público.
import type { ctx } from "./org";
export type Membrete = { clave: string; corto: string; nombre: string; encabezado: string; pie: string; logo: string; color: string };

export async function cargarMembretes(sb: Awaited<ReturnType<typeof ctx>>["sb"]): Promise<Membrete[]> {
  const { data, error } = await sb.from("membretes").select("clave,corto,nombre,encabezado,pie,logo,color").order("orden");
  if (error) console.error("[PDF] membretes:", error.message); // sin la migración 0005 el PDF sale con la hoja sencilla
  return data ?? [];
}
// La hoja pedida en ?empresa=; si no existe, la primera; si no hay ninguna, una sencilla con el logo
export const elegirMembrete = (ms: Membrete[], clave: string | undefined, empresa = ""): Membrete =>
  ms.find(m => m.clave === clave) ?? ms[0] ?? { clave: "", corto: empresa, nombre: empresa, encabezado: "", pie: "", logo: "/logo-rocal-naranja.png", color: "#f2b705" };
