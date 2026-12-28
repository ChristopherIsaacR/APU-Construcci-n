"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";

type Falla = { ok: false; error: string; ayuda?: string };
export type Resultado = { ok: true; precios: number; matrices: number; obras: number; guardadas?: number } | Falla;
const FALLAS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar precios.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  insumo_no_disponible: { ok: false, error: "No se guardó nada: uno de los materiales ya no existe o cambió de tipo.", ayuda: "Recarga la página y vuelve a intentar." },
  cotizacion_no_existe: { ok: false, error: "Esa cotización ya no existe.", ayuda: "Recarga la página para ver las de ahora." },
  precios_cambiaron: { ok: false, error: "No se guardó nada: alguien cambió un precio al mismo tiempo.", ayuda: "Recarga la página y vuelve a intentar." },
};
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(f => !isNaN(Date.parse(f)));
const nueva = z.object({ proveedor: z.string().trim().min(1).max(120), fecha, vence: fecha.nullable(), con_iva: z.boolean(), nota: z.string().trim().max(300),
  filas: z.array(z.object({ insumo_id: z.string().uuid(), capturado: z.number().min(0.0001).max(1e9), contenido: z.number().min(0.00000001).max(1e9), presentacion: z.string().trim().max(60) })).min(1).max(5000) });

async function correr(donde: string, funcion: string, args: (org: string) => Record<string, unknown>): Promise<Resultado> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const { data, error } = await c.sb.rpc(funcion, args(c.org));
  if (error) {
    const conocida = Object.keys(FALLAS).find(k => error.message.includes(k));
    if (conocida) return FALLAS[conocida];
    console.error(`[Cotizador] ${donde}:`, error.message);
    if (faltaMigracion(error)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0017_cotizador.sql en el editor SQL de Supabase y vuelve a intentar." };
    return { ok: false, error: "No se pudo guardar. Tus precios siguen como estaban.", ayuda: "Vuelve a intentarlo. Si sigue igual, avisa al desarrollador." };
  }
  revalidatePath("/", "layout"); // matrices, obras y demás pantallas se recalculan con el precio nuevo
  return { ok: true, ...(data as { precios: number; matrices: number; obras: number; guardadas?: number }) };
}

export async function guardarCotizaciones(entrada: z.input<typeof nueva>): Promise<Resultado> {
  const d = nueva.safeParse(entrada);
  if (!d.success) return { ok: false, error: "Falta un dato o no es válido.", ayuda: "Revisa el proveedor, las fechas y que los precios sean mayores que cero." };
  if (d.data.vence && d.data.vence < d.data.fecha) return { ok: false, error: "La cotización vence antes de su propia fecha.", ayuda: "Corrige una de las dos fechas." };
  return correr("guardar", "guardar_cotizaciones", org => ({ p_org: org, p_proveedor: d.data.proveedor, p_fecha: d.data.fecha, p_vence: d.data.vence, p_con_iva: d.data.con_iva, p_nota: d.data.nota, p_filas: d.data.filas }));
}
// proveedor null = usar siempre el más barato
export async function elegirProveedor(insumo: string, proveedor: string | null): Promise<Resultado> {
  if (!z.string().uuid().safeParse(insumo).success) return FALLAS.insumo_no_disponible;
  return correr("elegir", "elegir_proveedor", () => ({ p_insumo: insumo, p_proveedor: proveedor }));
}
export async function quitarCotizacion(id: string): Promise<Resultado> {
  if (!z.string().uuid().safeParse(id).success) return FALLAS.cotizacion_no_existe;
  return correr("quitar", "quitar_cotizacion", () => ({ p_id: id }));
}
