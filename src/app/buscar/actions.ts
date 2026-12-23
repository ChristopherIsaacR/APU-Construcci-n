"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";

type Falla = { ok: false; error: string; ayuda?: string };
// Agrega un análisis a otra obra. copia: matriz aparte, que se puede cambiar sin afectar a las demás obras.
export async function usarAnalisis(entrada: { apu: string; obra: string; cantidad: number; copia: boolean }): Promise<{ ok: true; apu: string } | Falla> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return { ok: false, error: "No tienes permiso para cambiar obras.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." };
  const d = z.object({ apu: z.string().uuid(), obra: z.string().uuid(), cantidad: z.number().positive().max(1e9), copia: z.boolean() }).safeParse(entrada);
  if (!d.success) return { ok: false, error: "Elige la obra y escribe una cantidad mayor que cero." };
  const { data, error } = await c.sb.rpc("usar_analisis", { p_apu: d.data.apu, p_project: d.data.obra, p_cantidad: d.data.cantidad, p_copia: d.data.copia });
  if (error) {
    if (error.message.includes("presupuesto_entregado")) return { ok: false, error: "Esa obra ya está entregada y no admite cambios.", ayuda: "Elige otra, o reábrela primero desde su presupuesto." };
    if (error.message.includes("ya_no_existe")) return { ok: false, error: "El análisis o la obra ya no existe.", ayuda: "Recarga la página y vuelve a buscar." };
    if (error.message.includes("sin_permiso")) return { ok: false, error: "No tienes permiso para cambiar obras." };
    console.error("[Buscar] usar:", error.message);
    if (faltaMigracion(error)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0016_obras.sql en el editor SQL de Supabase y vuelve a intentar." };
    return { ok: false, error: "No se pudo agregar.", ayuda: "Vuelve a intentarlo. Si sigue igual, avisa al desarrollador." };
  }
  revalidatePath("/", "layout");
  return { ok: true, apu: String(data) };
}
