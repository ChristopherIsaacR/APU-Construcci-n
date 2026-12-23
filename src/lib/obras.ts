// Resumen de todas las obras para el inicio. Los totales los calcula obras_resumen() en la base de datos.
import type { ctx } from "./org";
import { faltaMigracion } from "./entrega";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

export type Obra = { id: string; nombre: string; cliente: string | null; ubicacion: string | null; fecha: string; conceptos: number; sin_precio: number; subtotal: number; total: number; entregado: string | null; programa: boolean; estimaciones: number; ejecutado: number; estimado: number; cobrado: number };
export const ESTADOS = { captura: "En captura", entregada: "Entregada", obra: "En obra", terminada: "Terminada" } as const;
export type Estado = keyof typeof ESTADOS;
// Terminada: ya se estimó todo el contrato (con un peso de margen por los redondeos)
export const estadoDe = (o: Pick<Obra, "entregado" | "estimaciones" | "ejecutado" | "subtotal">): Estado => !o.entregado ? "captura" : !o.estimaciones ? "entregada" : o.ejecutado >= o.subtotal - 1 ? "terminada" : "obra";

export async function cargarObras(sb: SB): Promise<{ obras: Obra[]; falta: boolean }> {
  const { data, error } = await sb.rpc("obras_resumen");
  if (!error) return { falta: false, obras: (data as Obra[]).map(o => ({ ...o, subtotal: Number(o.subtotal), total: Number(o.total), ejecutado: Number(o.ejecutado), estimado: Number(o.estimado), cobrado: Number(o.cobrado) })) };
  if (!faltaMigracion(error)) throw new Error(error.message);
  // Sin la migración 0016 se ve la lista sencilla, para no dejar a nadie sin entrar a sus obras
  const { data: ps, error: e } = await sb.from("projects").select("id,nombre,cliente,ubicacion,fecha").order("created_at", { ascending: false }).limit(500);
  if (e) throw new Error(e.message);
  return { falta: true, obras: (ps ?? []).map(p => ({ ...p, conceptos: 0, sin_precio: 0, subtotal: 0, total: 0, entregado: null, programa: false, estimaciones: 0, ejecutado: 0, estimado: 0, cobrado: 0 })) };
}
