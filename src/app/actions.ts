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
  const d = z.object({ tipo: z.enum(["material", "mano_obra", "maquinaria", "herramienta", "subcontrato"]), clave: txt(40), descripcion: txt(), unidad: txt(20), precio: num() })
    .parse(datos(f));
  fail((await sb.from("insumos").insert({ ...d, org_id: org })).error);
  revalidatePath("/insumos");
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
  const d = z.object({ apu_id: z.string().uuid(), insumo_id: z.string().uuid(), cantidad: num(1e6) }).parse(datos(f));
  fail((await sb.from("apu_lines").insert({ ...d, org_id: org })).error);
  revalidatePath(`/apus/${d.apu_id}`);
}
export async function borrar(f: FormData) {
  const { sb } = await w();
  const d = z.object({ tabla: z.enum(["insumos", "apus", "apu_lines", "projects", "budget_items"]), id: z.string().uuid(), volver: z.string().startsWith("/") }).parse(datos(f));
  fail((await sb.from(d.tabla).delete().eq("id", d.id)).error);
  revalidatePath(d.volver);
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
