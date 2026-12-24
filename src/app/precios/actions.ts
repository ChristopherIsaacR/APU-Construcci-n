"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { atipico } from "@/lib/listas";

async function w() { const c = await ctx(); if (!c.org || !c.canWrite) throw new Error("Sin permiso para editar"); return { ...c, org: c.org }; }
const id = z.string().uuid();
const volver = (msg: string, q = "") => { revalidatePath("/precios"); revalidatePath("/proyectos", "layout"); redirect(`/precios?msg=${encodeURIComponent(msg.slice(0, 600))}${q}`); };
const opcional = z.string().trim().max(200).transform(s => s || null);
const fecha = z.string().trim().transform(s => s || null).refine(s => s === null || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))), "fecha");
const fila = z.object({ precio: z.coerce.number().positive().max(1e9), proveedor: opcional, referencia: opcional, cotizado_el: fecha });

export async function crearLista(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ region: z.enum(["puebla", "tlaxcala"]), nombre: z.string().trim().min(1).max(80) }).parse(Object.fromEntries(f));
  const { error } = await sb.from("listas_precios").insert({ ...d, org_id: org });
  volver(error ? error.message : "Lista creada.");
}
// CSV con encabezados: clave,precio,proveedor,referencia,fecha (AAAA-MM-DD)
export async function cargarPrecios(f: FormData) {
  const { sb, org } = await w();
  const lista = id.parse(f.get("lista")), file = f.get("archivo") as File;
  if (!file?.size || file.size > 1e6) volver("Sube un CSV de máximo 1 MB.");
  const [enc, ...filas] = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim()).map(l => l.split(",").map(c => c.trim()));
  const col = (n: string) => enc?.findIndex(h => h.toLowerCase() === n) ?? -1;
  if (col("clave") < 0 || col("precio") < 0) volver('El archivo necesita las columnas "clave" y "precio".');
  const ins = await todas<{ id: string; clave: string; precio: number }>((a, b) => sb.from("insumos").select("id,clave,precio").eq("org_id", org).order("clave").range(a, b));
  const porClave = new Map(ins.map(i => [i.clave, i]));
  const malas: string[] = [], raras: string[] = [], nuevos = new Map<string, object>();
  filas.forEach((c, n) => {
    const i = porClave.get(c[col("clave")]);
    const p = fila.safeParse({ precio: c[col("precio")], proveedor: c[col("proveedor")] ?? "", referencia: c[col("referencia")] ?? "", cotizado_el: c[col("fecha")] ?? "" });
    if (!i || !p.success) { malas.push(String(n + 2)); return; }
    if (atipico(Number(i.precio), p.data.precio)) raras.push(i.clave);
    nuevos.set(i.id, { ...p.data, lista_id: lista, org_id: org, insumo_id: i.id });
  });
  if (malas.length) volver(`No se guardó nada. Revisa las filas ${malas.slice(0, 30).join(", ")}.`);
  const { error } = await sb.from("precios").upsert([...nuevos.values()]);
  volver(error ? error.message : `${nuevos.size} precios guardados.${raras.length ? ` Revisa cambios de 25 % o más: ${raras.slice(0, 20).join(", ")}.` : ""}`);
}
export async function publicarLista(f: FormData) {
  const { sb } = await w();
  const { error } = await sb.from("listas_precios").update({ publicada_at: new Date().toISOString() }).eq("id", id.parse(f.get("lista")));
  volver(error ? error.message : "Lista publicada: sus precios ya no se pueden cambiar.");
}
export async function asignarLista(f: FormData) {
  const { sb } = await w();
  const obra = id.parse(f.get("obra")), lista = f.get("lista") ? id.parse(f.get("lista")) : null;
  const { error } = await sb.from("projects").update({ lista_id: lista }).eq("id", obra);
  volver(error ? (error.message.includes("entregado") ? "El presupuesto ya se entregó; reábrelo para cambiar la lista." : error.message) : "Lista asignada.", `&obra=${obra}`);
}
export async function capturarPrecio(f: FormData) {
  const { sb, org } = await w();
  const k = z.object({ obra: id, lista: id, insumo: id }).parse(Object.fromEntries(f));
  const p = fila.safeParse(Object.fromEntries(f));
  if (!p.success) volver("Revisa el precio y la fecha.", `&obra=${k.obra}`);
  const { error } = await sb.from("precios").insert({ ...p.data!, lista_id: k.lista, insumo_id: k.insumo, org_id: org });
  volver(error ? error.message : "Precio capturado.", `&obra=${k.obra}`);
}
// Vacío = usar el porcentaje de cada matriz
export async function guardarPorcentajes(f: FormData) {
  const { sb } = await w();
  const pct = z.string().trim().transform(s => s === "" ? null : Number(s)).refine(n => n === null || (n >= 0 && n <= 100));
  const obra = id.parse(f.get("obra"));
  const p = z.object({ indirecto_pct: pct, financiamiento_pct: pct, utilidad_pct: pct, cargos_pct: pct }).safeParse(Object.fromEntries(f));
  if (!p.success) volver("Los porcentajes van de 0 a 100.", `&obra=${obra}`);
  const { error } = await sb.from("projects").update(p.data!).eq("id", obra);
  volver(error ? error.message : "Porcentajes guardados.", `&obra=${obra}`);
}
