import type { ctx } from "./org";
import { cargarExplosion, todas } from "./explosion";
import { TIPOS_COTIZABLES, type InsumoCot } from "./cotizador";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

// Los materiales que se pueden cotizar. Con obra: solo los que lleva, con la cantidad que necesita.
export async function materialesPara(sb: SB, obra?: string): Promise<{ insumos: InsumoCot[]; obra: string | null }> {
  const [filas, e] = await Promise.all([
    // "*": así la página abre aunque falte correr la migración 0017
    todas<Record<string, unknown>>((a, b) => sb.from("insumos").select("*").in("tipo", TIPOS_COTIZABLES).order("clave").order("id").range(a, b)),
    obra ? cargarExplosion(sb, obra) : null]);
  const cantidad = e && new Map(e.renglones.map(r => [r.id, r.cantidad]));
  const insumos = filas.map(i => ({ id: String(i.id), clave: String(i.clave), descripcion: String(i.descripcion), unidad: String(i.unidad), tipo: String(i.tipo), precio: Number(i.precio), fijo: (i.proveedor_fijo as string | null) ?? null, cantidad: cantidad?.get(String(i.id)) }));
  return { obra: e ? e.proyecto.nombre : null, insumos: cantidad ? insumos.filter(i => i.cantidad) : insumos };
}
