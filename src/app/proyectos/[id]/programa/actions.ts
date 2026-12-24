"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { dia, fechaOk, MAX_DIAS, revisarPlazo, type DatosPrograma } from "@/lib/programa";

type Falla = { ok: false; error: string; ayuda?: string };
const FALLAS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar el programa.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  programa_cambio: { ok: false, error: "No se guardó: alguien cambió este programa mientras lo editabas.", ayuda: "Recarga la página para ver sus cambios. Los tuyos tendrás que ponerlos de nuevo." },
};
const fecha = z.string().refine(fechaOk);
const esquema = z.object({ inicio: fecha, fin: fecha, semana: z.union([z.literal(5), z.literal(6), z.literal(7)]), periodo: z.enum(["semana", "quincena", "mes"]),
  fechas: z.record(z.string().uuid(), z.tuple([fecha, fecha]).refine(([a, b]) => a <= b)) });

export async function guardarPrograma(projectId: string, entrada: DatosPrograma, version: number): Promise<{ ok: true; version: number } | Falla> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const id = z.string().uuid().safeParse(projectId), d = esquema.safeParse(entrada), v = z.number().int().min(0).safeParse(version);
  if (!id.success || !d.success || !v.success) return { ok: false, error: "Una de las fechas no es válida.", ayuda: "Revisa que cada concepto termine el mismo día que empieza o después." };
  const plazo = revisarPlazo(d.data);
  if (plazo) return { ok: false, error: plazo };
  const lejos = Object.values(d.data.fechas).some(([a, b]) => Math.abs(dia(a) - dia(d.data.inicio)) > MAX_DIAS || Math.abs(dia(b) - dia(d.data.inicio)) > MAX_DIAS);
  if (lejos || Object.keys(d.data.fechas).length > 5000) return { ok: false, error: "Hay un concepto muy lejos de las fechas de la obra.", ayuda: "Revisa el año de cada fecha." };
  const { data, error } = await c.sb.rpc("guardar_programa", { p_project: id.data, p_datos: d.data, p_version: v.data });
  if (error) {
    const conocida = Object.keys(FALLAS).find(k => error.message.includes(k));
    if (conocida) return FALLAS[conocida];
    console.error("[Programa] guardar:", error.message);
    if (faltaMigracion(error)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0013_programa.sql en el editor SQL de Supabase y vuelve a intentar. No cierres esta página para no perder las fechas." };
    return { ok: false, error: "No se pudo guardar el programa.", ayuda: "Vuelve a intentarlo sin cerrar la página. Si sigue igual, avisa al desarrollador." };
  }
  revalidatePath(`/proyectos/${id.data}/programa`, "layout");
  return { ok: true, version: Number(data) };
}
