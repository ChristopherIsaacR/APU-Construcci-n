import { todas } from "./explosion";
// Análisis de una matriz de APU (renglones agrupados, subtotales, cargos, costo directo y precio unitario).
// Lo usan la pantalla de la matriz y su tarjeta para imprimir, así ambas muestran los mismos números.
import type { ctx } from "./org";
type SB = Awaited<ReturnType<typeof ctx>>["sb"];

// Grupos de la tarjeta de APU, en el orden en que se presentan
export const GRUPOS = [["material", "Materiales"], ["mano_obra", "Mano de obra"], ["maquinaria", "Maquinaria y equipo"], ["herramienta", "Herramienta"], ["subcontrato", "Subcontratos"], ["basico", "Básicos"]] as const;
export type Linea = { id: string; cantidad: number; clave: string; descripcion: string; unidad: string; grupo: string; precio: number; base?: number; fsr?: number; esMatriz: boolean };
export const SOBRE = [["indirecto_pct", "Indirectos"], ["financiamiento_pct", "Financiamiento"], ["utilidad_pct", "Utilidad"], ["cargos_pct", "Cargos adicionales"]] as const;

// Costo directo de varias matrices básicas/cuadrillas a la vez
export async function costosDirectos(sb: SB, ids: string[]) {
  return Object.fromEntries(await Promise.all([...new Set(ids)].map(async sid => [sid, Number((await sb.rpc("apu_costo_directo", { p_apu: sid })).data ?? 0)] as const))) as Record<string, number>;
}

// obra: usa la lista de precios y los porcentajes de ese presupuesto
export async function cargarAnalisis(sb: SB, id: string, extrasCd: string[] = [], obra?: string) {
  const { data: a } = await sb.from("apus").select("*").eq("id", id).maybeSingle();
  if (!a) return null;
  const { data: pr } = obra ? await sb.from("projects").select("*").eq("id", obra).maybeSingle() : { data: null };
  if (obra && !pr) return null;
  const lista: string | null = pr?.lista_id ?? null;
  for (const [k] of SOBRE) if (pr && pr[k] != null) a[k] = pr[k];
  const deLista = new Map<string, number>();
  if (lista) for (const x of await todas<{ insumo_id: string; precio: number }>((d, h) => sb.from("precios").select("insumo_id,precio").eq("lista_id", lista).order("insumo_id").range(d, h))) deLista.set(x.insumo_id, Number(x.precio));
  const costo = (sid: string) => lista ? sb.rpc("apu_costo_directo_en", { p_apu: sid, p_lista: lista }) : sb.rpc("apu_costo_directo", { p_apu: sid });
  const [{ data: raw, error }, cd, pu] = await Promise.all([
    sb.from("apu_lines").select("id,cantidad,sub_apu_id,ins:insumos(id,clave,descripcion,unidad,precio,tipo,fsr),sub:apus!apu_lines_sub_fk(clave,descripcion,unidad,tipo)").eq("apu_id", id),
    costo(id), obra ? sb.rpc("apu_pu_obra", { p_apu: id, p_project: obra }) : sb.rpc("apu_precio_unitario", { p_apu: id })]);
  if (error) throw new Error(error.message);
  const subIds: string[] = [...new Set<string>([...(raw ?? []).map((l: any) => l.sub_apu_id).filter(Boolean), ...extrasCd])];
  const subCd: Record<string, number> = Object.fromEntries(await Promise.all(subIds.map(async s => [s, Number((await costo(s)).data ?? 0)] as const)));
  if (lista) for (const l of (raw ?? []) as any[]) if (l.ins) l.ins.precio = deLista.get(l.ins.id) ?? 0;
  const lineas: Linea[] = (raw ?? []).map((l: any) => l.ins
    ? { id: l.id, cantidad: Number(l.cantidad), clave: l.ins.clave, descripcion: l.ins.descripcion, unidad: l.ins.unidad, grupo: l.ins.tipo, esMatriz: false,
        precio: Number(l.ins.precio) * (l.ins.tipo === "mano_obra" ? Number(l.ins.fsr ?? 1) : 1), base: Number(l.ins.precio), fsr: Number(l.ins.fsr ?? 1) }
    : { id: l.id, cantidad: Number(l.cantidad), clave: l.sub?.clave, descripcion: l.sub?.descripcion, unidad: l.sub?.unidad, esMatriz: true,
        grupo: l.sub?.tipo === "cuadrilla" ? "mano_obra" : "basico", precio: subCd[l.sub_apu_id] ?? 0 });
  lineas.sort((x, y) => String(x.clave).localeCompare(String(y.clave), "es", { numeric: true }));
  const sub = (g: string) => lineas.filter(l => l.grupo === g).reduce((s, l) => s + l.cantidad * l.precio, 0);
  const mo = sub("mano_obra");
  const factor = (1 + a.indirecto_pct / 100) * (1 + a.financiamiento_pct / 100) * (1 + a.utilidad_pct / 100) * (1 + a.cargos_pct / 100);
  return { incompleta: cd.data == null, a, lineas, sub, subCd, mo, herr: mo * Number(a.herramienta_pct) / 100, seg: mo * Number(a.seguridad_pct) / 100,
    cd: Number(cd.data ?? 0), pu: Number(pu.data ?? 0), factor, esConcepto: (a.tipo ?? "concepto") === "concepto" };
}
