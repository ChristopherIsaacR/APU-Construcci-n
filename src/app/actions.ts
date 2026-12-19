"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ctx } from "@/lib/org";
const num = (max = 1e9) => z.coerce.number().min(0).max(max);
const txt = (max = 300) => z.string().trim().min(1).max(max);
async function w() { const c = await ctx(); if (!c.org || !c.canWrite) throw new Error("Sin permiso para editar"); return { ...c, org: c.org }; }
// Convierte FormData en objeto sin depender de dom.iterable
const datos = (f: FormData) => { const o: Record<string, FormDataEntryValue> = {}; f.forEach((v, k) => { o[k] = v; }); return o; };
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };

export async function crearOrg(f: FormData) {
  const { sb } = await ctx();
  const n = txt(120).min(2).safeParse(f.get("name"));
  if (!n.success) redirect("/?error=" + encodeURIComponent("El nombre debe tener entre 2 y 120 caracteres"));
  const { error } = await sb.rpc("create_organization", { p_name: n.data });
  if (error) redirect("/?error=" + encodeURIComponent(error.message)); // muestra el motivo real en pantalla
  redirect("/");
}
export async function salir() { const { sb } = await ctx(); await sb.auth.signOut(); redirect("/login"); }

export async function crearInsumo(f: FormData) {
  const { sb, org } = await w();
  const d = insumoSchema.parse(datos(f));
  const { error } = await sb.from("insumos").insert({ ...d, org_id: org });
  if (error) redirect("/insumos?error=" + encodeURIComponent(msg(error.message)));
  revalidatePath("/insumos");
}
const insumoSchema = z.object({ tipo: z.enum(["material", "mano_obra", "maquinaria", "herramienta", "subcontrato"]), clave: txt(40), descripcion: txt(), unidad: txt(20), precio: num() });
const msg = (m: string) => m.includes("duplicate key") ? "Ya existe otro registro con esa clave" : m;
export async function editarInsumo(f: FormData) {
  const { sb } = await w();
  const { id, volver, ...d } = insumoSchema.extend({ id: z.string().uuid(), volver: z.string().startsWith("/insumos") }).parse(datos(f));
  const { error } = await sb.from("insumos").update(d).eq("id", id);
  if (error) redirect(`/insumos?editar=${id}&error=` + encodeURIComponent(msg(error.message)));
  revalidatePath("/insumos"); revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout");
  redirect(volver);
}
// No deja borrar un insumo que usan matrices: avisa en cuáles
export async function borrarInsumo(f: FormData) {
  const { sb } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: usos } = await sb.from("apu_lines").select("apus(clave)").eq("insumo_id", id).limit(20);
  if (usos?.length) {
    const claves = [...new Set(usos.map((u: any) => u.apus?.clave).filter(Boolean))].join(", ");
    redirect("/insumos?error=" + encodeURIComponent(`No se puede eliminar: el insumo se usa en las matrices ${claves}. Quítalo de esas matrices primero.`));
  }
  fail((await sb.from("insumos").delete().eq("id", id)).error);
  revalidatePath("/insumos");
}
// No deja borrar una matriz que usan presupuestos: avisa en cuáles
export async function borrarApu(f: FormData) {
  const { sb } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: usos } = await sb.from("budget_items").select("projects(nombre)").eq("apu_id", id).limit(50);
  if (usos?.length) {
    const nombres = [...new Set(usos.map((u: any) => u.projects?.nombre).filter(Boolean))].slice(0, 10).join(", ");
    redirect(`/apus/${id}?error=` + encodeURIComponent(`No se puede eliminar: la matriz se usa en los presupuestos ${nombres}. Quítala de esos presupuestos primero.`));
  }
  fail((await sb.from("apus").delete().eq("id", id)).error);
  revalidatePath("/apus"); redirect("/apus");
}
export async function actualizarLinea(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), apu_id: z.string().uuid(), cantidad: num(1e6) }).parse(datos(f));
  fail((await sb.from("apu_lines").update({ cantidad: d.cantidad }).eq("id", d.id)).error);
  revalidatePath(`/apus/${d.apu_id}`);
}
export async function actualizarConcepto(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), project_id: z.string().uuid(), cantidad: num(1e9) }).parse(datos(f));
  fail((await sb.from("budget_items").update({ cantidad: d.cantidad }).eq("id", d.id)).error);
  revalidatePath(`/proyectos/${d.project_id}`);
}
export async function duplicarApu(f: FormData) {
  const { sb, org } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: a, error } = await sb.from("apus").select("clave,descripcion,unidad,indirecto_pct,financiamiento_pct,utilidad_pct,cargos_pct").eq("id", id).single();
  fail(error);
  // Busca una clave libre: CLAVE-COPIA, CLAVE-COPIA2, ...
  const { data: usadas } = await sb.from("apus").select("clave").eq("org_id", org).like("clave", `${a!.clave}-COPIA%`);
  const set = new Set(usadas?.map(u => u.clave));
  let clave = `${a!.clave}-COPIA`; for (let n = 2; set.has(clave); n++) clave = `${a!.clave}-COPIA${n}`;
  const { data: nuevo, error: e2 } = await sb.from("apus").insert({ ...a!, clave: clave.slice(0, 40), descripcion: `${a!.descripcion} (copia)`.slice(0, 300), org_id: org }).select("id").single();
  fail(e2);
  const { data: lines } = await sb.from("apu_lines").select("insumo_id,cantidad").eq("apu_id", id);
  if (lines?.length) {
    const { error: e3 } = await sb.from("apu_lines").insert(lines.map(l => ({ ...l, apu_id: nuevo!.id, org_id: org })));
    if (e3) { await sb.from("apus").delete().eq("id", nuevo!.id); fail(e3); }
  }
  revalidatePath("/apus"); redirect(`/apus/${nuevo!.id}`);
}
export async function crearApu(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ clave: txt(40), descripcion: txt(), unidad: txt(20) }).parse(datos(f));
  const { data, error } = await sb.from("apus").insert({ ...d, org_id: org }).select("id").single();
  fail(error); redirect(`/apus/${data!.id}`);
}
export async function actualizarPct(f: FormData) {
  const { sb } = await w();
  const p = z.object({ id: z.string().uuid(), indirecto_pct: num(100), financiamiento_pct: num(100), utilidad_pct: num(100), cargos_pct: num(100) }).parse(datos(f));
  const { id, ...rest } = p;
  fail((await sb.from("apus").update(rest).eq("id", id)).error);
  revalidatePath(`/apus/${id}`);
}
export async function agregarLinea(f: FormData) {
  const { sb, org } = await w();
  // El buscador manda el texto "CLAVE — descripción (unidad)"; se toma la clave
  const { insumo, ...d } = z.object({ apu_id: z.string().uuid(), insumo: txt(400), cantidad: num(1e6) }).parse(datos(f));
  const clave = insumo.split(" — ")[0].trim();
  const { data: i } = await sb.from("insumos").select("id").eq("org_id", org).eq("clave", clave).maybeSingle();
  if (!i) redirect(`/apus/${d.apu_id}?error=` + encodeURIComponent(`No existe un insumo con la clave "${clave.slice(0, 40)}". Elígelo de la lista.`));
  fail((await sb.from("apu_lines").insert({ ...d, insumo_id: i.id, org_id: org })).error);
  revalidatePath(`/apus/${d.apu_id}`);
}
export async function borrar(f: FormData) {
  const { sb } = await w();
  const d = z.object({ tabla: z.enum(["insumos", "apus", "apu_lines", "projects", "budget_items"]), id: z.string().uuid(), volver: z.string().regex(/^\/(?!\/)/) }).parse(datos(f));
  fail((await sb.from(d.tabla).delete().eq("id", d.id)).error);
  revalidatePath(d.volver);
  redirect(d.volver); // si se borró la página actual (presupuesto), regresa a la lista en vez de un 404
}

export async function crearProyecto(f: FormData) {
  const { sb, org } = await w();
  const nombre = txt(200).parse(f.get("nombre"));
  const { data, error } = await sb.from("projects").insert({ nombre, org_id: org }).select("id").single();
  fail(error); redirect(`/proyectos/${data!.id}`);
}
export async function agregarConcepto(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ project_id: z.string().uuid(), apu_id: z.string().uuid(), cantidad: num(1e9) }).parse(datos(f));
  fail((await sb.from("budget_items").insert({ ...d, org_id: org })).error);
  revalidatePath(`/proyectos/${d.project_id}`);
}
