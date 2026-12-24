import type { ctx } from "../org";
import { todas } from "../explosion";
import { coincide } from "./buscar";

type SB = Awaited<ReturnType<typeof ctx>>["sb"];
export type Fila = { clave: string; descripcion: string; unidad: string; pu: number | null; costo?: number | null; fuente: string };
const MAX = 10;

// Precios de cotizaciones ya entregadas
export async function consultarHistorial(sb: SB, org: string, concepto: string, proyecto: string) {
  const filas = await todas<any>((a, b) => sb.from("cotizaciones_historicas").select("*").eq("org_id", org).order("entregada_el", { ascending: false }).order("entrega_id").order("n").range(a, b));
  const si = filas.filter(f => coincide(`${f.clave} ${f.descripcion}`, concepto) && coincide(f.proyecto ?? "", proyecto));
  return { aviso: undefined as string | undefined, total: si.length, filas: si.slice(0, MAX).map((f): Fila => ({ clave: f.clave, descripcion: f.descripcion, unidad: f.unidad, pu: Number(f.pu),
    fuente: `${f.proyecto}, entregada el ${new Date(f.entregada_el).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City" })}${f.vigente ? "" : " (reabierta después)"}` })) };
}

// Cálculo de hoy. La aritmética la hace la base de datos.
export async function calcularApu(sb: SB, org: string, concepto: string, proyecto: string) {
  let obra: { id: string; nombre: string; lista_id: string | null } | null = null;
  if (proyecto.trim()) {
    const obras = await todas<any>((a, b) => sb.from("projects").select("id,nombre,lista_id").eq("org_id", org).order("id").range(a, b));
    const si = obras.filter(o => coincide(o.nombre, proyecto));
    if (si.length !== 1) return { total: 0, filas: [] as Fila[], aviso: si.length ? `Hay varias obras parecidas: ${si.slice(0, 5).map(o => o.nombre).join(", ")}. ¿Cuál es?` : `No encontré la obra «${proyecto}».` };
    obra = si[0];
  }
  const apus = await todas<any>((a, b) => sb.from("apus").select("id,clave,descripcion,unidad").eq("org_id", org).eq("tipo", "concepto").order("clave").range(a, b));
  const si = apus.filter(x => coincide(`${x.clave} ${x.descripcion}`, concepto));
  const fuente = obra ? `precios y porcentajes de ${obra.nombre}` : "precios del catálogo";
  const filas = await Promise.all(si.slice(0, MAX).map(async (x): Promise<Fila> => {
    const [cd, pu] = await Promise.all([
      obra?.lista_id ? sb.rpc("apu_costo_directo_en", { p_apu: x.id, p_lista: obra.lista_id }) : sb.rpc("apu_costo_directo", { p_apu: x.id }),
      obra ? sb.rpc("apu_pu_obra", { p_apu: x.id, p_project: obra.id }) : sb.rpc("apu_precio_unitario", { p_apu: x.id })]);
    if (cd.error || pu.error) throw new Error((cd.error ?? pu.error)!.message);
    return { clave: x.clave, descripcion: x.descripcion, unidad: x.unidad, costo: cd.data == null ? null : Number(cd.data), pu: pu.data == null ? null : Number(pu.data), fuente };
  }));
  return { total: si.length, filas, aviso: undefined as string | undefined };
}
