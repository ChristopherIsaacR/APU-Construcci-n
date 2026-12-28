"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { cargarEstimaciones } from "@/lib/cargarEstimaciones";
import { MAX_RENGLONES, totalGenerador, type Generadores } from "@/lib/generadores";
import { calcularEstimaciones, revisarEstimacion, type Condiciones } from "@/lib/estimaciones";

type Falla = { ok: false; error: string; ayuda?: string };
const FALLAS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar estimaciones.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  sin_entregar: { ok: false, error: "El presupuesto no está marcado como entregado.", ayuda: "En el paso Entregar presiona Marcar como entregado: así se cobra siempre con los mismos precios." },
  estimacion_cambio: { ok: false, error: "No se hizo el cambio: alguien modificó las estimaciones de esta obra.", ayuda: "Recarga la página para verlas al día. Solo se puede cambiar la última, y si no está pagada." },
  fechas_encimadas: { ok: false, error: "El periodo se encima con una estimación anterior.", ayuda: "Debe empezar después de que terminó la anterior." },
};
const falla = (donde: string, e: { code?: string; message: string }): Falla => {
  const conocida = Object.keys(FALLAS).find(k => e.message.includes(k));
  if (conocida) return FALLAS[conocida];
  console.error(`[Estimaciones] ${donde}:`, e.message);
  if (faltaMigracion(e) || e.code === "42703") return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0015_generadores.sql en el editor SQL de Supabase y vuelve a intentar." };
  return { ok: false, error: "No se pudo guardar el cambio.", ayuda: "Vuelve a intentarlo. Si sigue igual, avisa al desarrollador." };
};
const refrescar = (id: string) => revalidatePath(`/proyectos/${id}`, "layout");
const medida = z.number().min(0).max(1e7);
const esquema = z.object({ numero: z.number().int().min(1).max(1000), version: z.number().int().min(0), de: z.string().max(10), a: z.string().max(10), neto: z.number(),
  cantidades: z.record(z.string().uuid(), z.number().min(0).max(1e10)),
  generadores: z.record(z.string().uuid(), z.array(z.object({ ubicacion: z.string().trim().max(200), largo: medida.nullable(), ancho: medida.nullable(), alto: medida.nullable(), factor: medida.nullable(), piezas: medida, resta: z.boolean() })).min(1).max(MAX_RENGLONES)),
  condiciones: z.object({ anticipo_pct: z.number().min(0).max(100), retenciones: z.array(z.object({ nombre: z.string().trim().min(1).max(80), tipo: z.enum(["pct", "monto"]), valor: z.number().min(0).max(1e10) })).max(15) }) });

// version 0 = nueva. neto: el que vio el usuario; se vuelve a calcular aquí y debe coincidir.
export async function guardarEstimacion(projectId: string, entrada: { numero: number; version: number; de: string; a: string; neto: number; cantidades: Record<string, number>; generadores: Generadores; condiciones: Condiciones }): Promise<{ ok: true; numero: number; version: number } | Falla> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const id = z.string().uuid().safeParse(projectId), e = esquema.safeParse(entrada);
  if (!id.success || !e.success) return { ok: false, error: "Uno de los datos no es válido.", ayuda: "Revisa que las cantidades y los descuentos no sean negativos y que cada descuento tenga nombre." };
  const x = await cargarEstimaciones(c.sb, id.data);
  if (!x) return FALLAS.estimacion_cambio;
  if (x.error) return falla("leer", x.error);
  if (!x.p.entrega) return FALLAS.sin_entregar;
  const previas = x.lista.filter(y => y.numero < e.data.numero), ids = new Set(x.p.conceptos.map(y => y.id));
  // Si un concepto trae medidas, su cantidad es la que dan las medidas
  const generadores = Object.fromEntries(Object.entries(e.data.generadores).filter(([k]) => ids.has(k))), medidas = Object.entries(generadores).map(([k, v]) => [k, totalGenerador(v)] as const);
  if (medidas.some(([, v]) => v <= 0)) return { ok: false, error: "Las medidas de un concepto dan cero o menos.", ayuda: "Revisa lo que se resta en sus números generadores." };
  const cantidades = Object.fromEntries([...Object.entries(e.data.cantidades), ...medidas].filter(([k, v]) => v > 0 && ids.has(k)));
  const condiciones = { ...e.data.condiciones, ...(previas.length && { anticipo_pct: previas[0].condiciones.anticipo_pct }) }; // el anticipo es del contrato: lo fija la primera
  const r = calcularEstimaciones(x.p.conceptos, Number(x.p.proyecto.iva_pct), [...previas, { cantidades, condiciones }])[previas.length];
  const mal = revisarEstimacion(e.data, r, previas[previas.length - 1]);
  if (mal) return { ok: false, error: mal };
  if (Math.abs(r.neto - e.data.neto) > 0.001) return FALLAS.estimacion_cambio;
  const { data, error } = await c.sb.rpc("guardar_estimacion", { p_project: id.data, p_numero: e.data.numero, p_version: e.data.version, p_de: e.data.de, p_a: e.data.a, p_cantidades: cantidades, p_condiciones: condiciones, p_importe: r.importe, p_neto: r.neto, p_generadores: generadores });
  if (error) return falla("guardar", error);
  refrescar(id.data);
  return { ok: true, numero: e.data.numero, version: Number(data) };
}
// fecha null = quitar la marca de pagada
export async function pagarEstimacion(projectId: string, estimacion: string, fecha: string | null): Promise<{ ok: true } | Falla> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const d = z.object({ p: z.string().uuid(), e: z.string().uuid(), f: z.string().regex(/^20\d\d-\d\d-\d\d$/).nullable() }).safeParse({ p: projectId, e: estimacion, f: fecha });
  if (!d.success) return { ok: false, error: "Escribe la fecha en que te pagaron." };
  const { error } = await c.sb.rpc("pagar_estimacion", { p_id: d.data.e, p_fecha: d.data.f });
  if (error) return falla("pagar", error);
  refrescar(d.data.p);
  return { ok: true };
}
export async function eliminarEstimacion(projectId: string, estimacion: string): Promise<{ ok: true } | Falla> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const d = z.object({ p: z.string().uuid(), e: z.string().uuid() }).safeParse({ p: projectId, e: estimacion });
  if (!d.success) return FALLAS.estimacion_cambio;
  const { error } = await c.sb.rpc("eliminar_estimacion", { p_id: d.data.e });
  if (error) return falla("eliminar", error);
  refrescar(d.data.p);
  return { ok: true };
}
