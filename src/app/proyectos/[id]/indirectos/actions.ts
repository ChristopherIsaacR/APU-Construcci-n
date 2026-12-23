"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { calcularIndirectos, CAMPO, CENTRAL, UNICOS, type DatosIndirectos, type MatrizInd } from "@/lib/indirectos";

type Falla = { ok: false; error: string; ayuda?: string };
const FALLAS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar los indirectos.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  presupuesto_entregado: { ok: false, error: "Este presupuesto está marcado como entregado.", ayuda: "Reábrelo primero para poder cambiar sus indirectos." },
  matrices_cambiaron: { ok: false, error: "No se cambió nada: alguien modificó una matriz mientras revisabas.", ayuda: "Recarga la página y vuelve a revisarlo." },
  costo_cambio: { ok: false, error: "No se cambió nada: el costo directo de la obra cambió mientras revisabas.", ayuda: "Recarga la página para calcular el porcentaje con el costo de ahora." },
  ya_deshecho: { ok: false, error: "Este cálculo ya se había deshecho.", ayuda: "Recarga la página para ver el historial al día." },
  hay_uno_mas_reciente: { ok: false, error: "Primero hay que deshacer un cálculo más reciente.", ayuda: "Otro cálculo cambió después las mismas matrices. Puede estar en otro presupuesto que también las usa." },
};
const falla = (donde: string, e: { code?: string; message: string }): Falla => {
  const conocida = Object.keys(FALLAS).find(x => e.message.includes(x));
  if (conocida) return FALLAS[conocida];
  console.error(`[Indirectos] ${donde}:`, e.message);
  if (faltaMigracion(e)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0011_indirectos.sql en el editor SQL de Supabase y vuelve a intentar." };
  return { ok: false, error: "No se pudo guardar. Tus indirectos siguen como estaban.", ayuda: "Vuelve a intentarlo. Si sigue igual, avisa al desarrollador." };
};

const monto = z.number().min(0).max(1e10);
const montos = (l: readonly (readonly [string, string, string])[]) => z.object(Object.fromEntries(l.map(([k]) => [k, monto])));
const esquema = z.object({ central: montos(CENTRAL), cd_anual: z.number().min(0).max(1e12), meses: z.number().min(0).max(240), campo: montos(CAMPO), unicos: montos(UNICOS) });

// matrices vacío = solo guarda los gastos. pct: el que vio el usuario; se vuelve a calcular con el costo directo actual y debe coincidir.
export async function guardarIndirectos(projectId: string, entrada: DatosIndirectos, pct: number, matrices: { id: string; antes: number }[]): Promise<{ ok: true; n: number } | Falla> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const id = z.string().uuid().safeParse(projectId), d = esquema.safeParse(entrada), m = z.array(z.object({ id: z.string().uuid(), antes: z.number().min(0).max(100) })).max(5000).safeParse(matrices);
  if (!id.success || !d.success || !m.success) return { ok: false, error: "Uno de los datos no es válido.", ayuda: "Revisa que todos los gastos sean números y no sean negativos." };
  const { data, error } = await c.sb.rpc("indirectos_matrices", { p_project: id.data });
  if (error) return falla("leer", error);
  const cd = (data as MatrizInd[]).reduce((s, x) => s + Number(x.importe), 0), r = calcularIndirectos(d.data as DatosIndirectos, cd);
  if (m.data.length) {
    if (!(r.pct <= 100)) return { ok: false, error: "El porcentaje no es válido.", ayuda: "Debe quedar entre 0 y 100. Revisa los gastos y el costo directo." };
    if (Math.abs(r.pct - pct) > 0.0005) return FALLAS.costo_cambio;
  }
  const { data: n, error: e2 } = await c.sb.rpc("aplicar_indirectos", { p_project: id.data, p_datos: d.data, p_pct: r.pct <= 100 ? r.pct : 0, p_cambios: m.data });
  if (e2) return falla("aplicar", e2);
  revalidatePath("/proyectos", "layout"); revalidatePath("/apus", "layout");
  return { ok: true, n: Number(n) };
}
export async function deshacerIndirectos(calculo: string): Promise<{ ok: true; n: number } | Falla> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const id = z.string().uuid().safeParse(calculo);
  if (!id.success) return FALLAS.ya_deshecho;
  const { data, error } = await c.sb.rpc("deshacer_indirectos", { p_id: id.data });
  if (error) return falla("deshacer", error);
  revalidatePath("/proyectos", "layout"); revalidatePath("/apus", "layout");
  return { ok: true, n: Number(data) };
}
