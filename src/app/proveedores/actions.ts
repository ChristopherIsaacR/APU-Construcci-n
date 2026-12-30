"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { atipico } from "@/lib/listas";
import { elegir } from "@/lib/proveedores";
import { normaliza } from "@/lib/texto";

async function w() { const c = await ctx(); if (!c.org || !c.canWrite) throw new Error("Sin permiso para editar"); return { ...c, org: c.org }; }
const volver = (msg: string) => { revalidatePath("/proveedores"); revalidatePath("/precios"); redirect(`/proveedores?msg=${encodeURIComponent(msg.slice(0, 600))}`); };
const id = z.string().uuid();
const Fila = z.object({ codigo: z.string().trim().min(1).max(80), descripcion: z.string().max(500), unidad: z.string().max(30),
  precio: z.number().positive().max(1e9), cotizado_el: z.string().transform(s => s || null), referencia: z.string().max(200).transform(s => s || null) });
type Insumo = { id: string; clave: string; descripcion: string; unidad: string; precio: number };
const insumos = (sb: Awaited<ReturnType<typeof ctx>>["sb"], org: string) =>
  todas<Insumo>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,precio").eq("org_id", org).order("clave").range(a, b));

export async function importarProveedor(nombre: string, filas: unknown[]): Promise<string> {
  const { sb, org } = await w();
  const n = z.string().trim().min(1).max(120).safeParse(nombre);
  if (!n.success || !filas.length || filas.length > 5000) return "Escribe el proveedor y sube entre 1 y 5,000 filas.";
  const validas = new Map<string, z.infer<typeof Fila>>(); let malas = 0;
  for (const f of filas) { const p = Fila.safeParse(f); if (p.success) validas.set(p.data.codigo, p.data); else malas++; }
  if (!validas.size) return "Ninguna fila tiene código y precio. Revisa los encabezados.";
  const { data: prov, error } = await sb.from("proveedores").upsert({ org_id: org, nombre: n.data }, { onConflict: "org_id,nombre" }).select("id").single();
  if (error) return error.message.includes("proveedores") ? "Falta correr la migración 0021_proveedores.sql." : error.message;
  const ya = new Set((await todas<{ codigo: string }>((a, b) => sb.from("proveedor_precios").select("codigo").eq("proveedor_id", prov.id).order("codigo").range(a, b))).map(x => x.codigo));
  const ins = await insumos(sb, org);
  const unidad = (u: string) => normaliza(u);
  const porClave = new Map(ins.map(i => [i.clave, i])), porTexto = new Map(ins.map(i => [`${normaliza(i.descripcion)}|${unidad(i.unidad)}`, i]));
  const todasFilas = [...validas.values()].map(f => ({ ...f, org_id: org, proveedor_id: prov.id }));
  // Las ya conocidas conservan su vínculo; las nuevas se vinculan solo si coinciden también en unidad
  const nuevas = todasFilas.filter(f => !ya.has(f.codigo)).map(f => {
    const c = porClave.get(f.codigo);
    const i = c && unidad(c.unidad) === unidad(f.unidad) ? c : porTexto.get(`${normaliza(f.descripcion)}|${unidad(f.unidad)}`);
    return { ...f, insumo_id: i?.id ?? null };
  });
  for (const grupo of [todasFilas.filter(f => ya.has(f.codigo)), nuevas]) if (grupo.length) {
    const r = await sb.from("proveedor_precios").upsert(grupo);
    if (r.error) return r.error.message;
  }
  revalidatePath("/proveedores");
  return `${validas.size} precios guardados; ${nuevas.filter(f => f.insumo_id).length} nuevos vinculados solos.${malas ? ` ${malas} filas omitidas por datos inválidos.` : ""}`;
}
export async function vincular(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ proveedor: id, codigo: z.string().min(1), clave: z.string().trim().min(1), factor: z.coerce.number().positive().max(1e6) }).safeParse(Object.fromEntries(f));
  if (!d.success) volver("Indica la clave del insumo y un factor mayor que cero.");
  const { data: i } = await sb.from("insumos").select("id").eq("org_id", org).eq("clave", d.data!.clave).maybeSingle();
  if (!i) volver(`No existe el insumo ${d.data!.clave}.`);
  const { error } = await sb.from("proveedor_precios").update({ insumo_id: i!.id, factor: d.data!.factor }).eq("proveedor_id", d.data!.proveedor).eq("codigo", d.data!.codigo);
  volver(error ? error.message : "Vinculado.");
}
export async function enviarALista(f: FormData) {
  const { sb, org } = await w();
  const lista = id.parse(f.get("lista"));
  const cots = await todas<any>((a, b) => sb.from("proveedor_precios").select("insumo_id,precio,factor,cotizado_el,referencia,proveedores(nombre)").eq("org_id", org).not("insumo_id", "is", null).order("proveedor_id").order("codigo").range(a, b));
  if (!cots.length) volver("No hay precios vinculados a insumos.");
  const elegidos = elegir(cots.map(c => ({ ...c, precio: Number(c.precio), factor: Number(c.factor), proveedor: c.proveedores.nombre })));
  const antes = new Map((await insumos(sb, org)).map(i => [i.id, i]));
  const raros = elegidos.filter(e => atipico(Number(antes.get(e.insumo_id)?.precio), e.precio)).map(e => antes.get(e.insumo_id)!.clave);
  const { error } = await sb.from("precios").upsert(elegidos.map(e => ({ ...e, lista_id: lista, org_id: org })));
  volver(error ? error.message : `${elegidos.length} precios enviados a la lista.${raros.length ? ` Revisa antes de publicar, cambian 25 % o más: ${raros.slice(0, 20).join(", ")}.` : ""}`);
}
