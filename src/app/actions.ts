"use server";
import { sinGanancia } from "@/lib/ganancia";
import type { Guardado } from "@/components/Ventana";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ctx } from "@/lib/org";
import { calcularPresupuesto } from "@/lib/presupuesto";
import { calcularExplosion, todas } from "@/lib/explosion";
import { calcularFsr, type DatosFsr } from "@/lib/fsr";
import { MAX_CONCEPTOS, mismaUnidad, unidadBase, type MatrizCat } from "@/lib/catalogo";
import { faltaMigracion } from "@/lib/entrega";
const num = (max = 1e9) => z.coerce.number().min(0).max(max);
const DESC_APU = 3000; // los conceptos de licitación son largos
const txt = (max = 300) => z.string().trim().min(1).max(max);
async function w() { const c = await ctx(); if (!c.org || !c.canWrite) throw new Error("Sin permiso para editar"); return { ...c, org: c.org }; }
// Convierte FormData en objeto sin depender de dom.iterable
const datos = (f: FormData) => { const o: Record<string, FormDataEntryValue> = {}; f.forEach((v, k) => { o[k] = v; }); return o; };
const fail = (e: { message: string } | null) => {
  // El presupuesto ya se entregó (p. ej. desde otra pestaña): regresa a él y explica por qué no se guardó
  const entregado = e?.message.match(/presupuesto_entregado:([0-9a-f-]{36})/)?.[1];
  if (entregado) { revalidatePath(`/proyectos/${entregado}`); redirect(`/proyectos/${entregado}?aviso=entregado`); }
  if (e) throw new Error(e.message);
};

export async function crearOrg(f: FormData) {
  const { sb, org } = await ctx();
  if (org) redirect("/"); // ya tiene empresa (otra pestaña o doble clic): no crea una segunda
  const n = txt(120).min(2).safeParse(f.get("name"));
  if (!n.success) redirect("/?error=" + encodeURIComponent("El nombre debe tener entre 2 y 120 caracteres"));
  const { error } = await sb.rpc("create_organization", { p_name: n.data });
  if (error) redirect("/?error=" + encodeURIComponent(error.message)); // muestra el motivo real en pantalla
  redirect("/");
}
export async function salir() { const { sb } = await ctx(); await sb.auth.signOut(); redirect("/login"); }

export async function crearInsumo(f: FormData): Promise<Guardado> {
  const { sb, org } = await w();
  const d = insumoSchema.parse(datos(f));
  const { error } = await sb.from("insumos").insert({ ...d, org_id: org });
  if (error) return { error: msg(error.message) };
  revalidatePath("/insumos"); return {};
}
const insumoSchema = z.object({ tipo: z.enum(["material", "mano_obra", "maquinaria", "herramienta", "subcontrato"]), clave: txt(40), descripcion: txt(), unidad: txt(20), precio: num(),
  fsr: z.preprocess(v => v === "" || v == null ? 1 : v, z.coerce.number().min(1).max(5)) })
  .transform(d => ({ ...d, fsr: d.tipo === "mano_obra" ? d.fsr : 1 }));  // el FSR solo aplica a mano de obra
const msg = (m: string) => m.includes("duplicate key") ? "Ya existe otro registro con esa clave" : m;
export async function editarInsumo(f: FormData) {
  const { sb } = await w();
  const { id, volver, ...d } = insumoSchema.and(z.object({ id: z.string().uuid(), volver: z.string().startsWith("/insumos") })).parse(datos(f));
  const { error } = await sb.from("insumos").update(d).eq("id", id);
  if (error) redirect(`/insumos?editar=${id}&error=` + encodeURIComponent(msg(error.message)));
  revalidatePath("/insumos"); revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout");
  redirect(volver);
}
// No deja borrar un insumo que usan matrices: avisa en cuáles
export async function borrarInsumo(f: FormData) {
  const { sb } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: usos } = await sb.from("apu_lines").select("apu:apus!apu_lines_apu_id_org_id_fkey(clave)").eq("insumo_id", id).limit(20);
  if (usos?.length) {
    const claves = [...new Set(usos.map((u: any) => u.apu?.clave).filter(Boolean))].join(", ");
    redirect("/insumos?error=" + encodeURIComponent(`No se puede eliminar: el insumo se usa en las matrices ${claves}. Quítalo de esas matrices primero.`));
  }
  fail((await sb.from("insumos").delete().eq("id", id)).error);
  revalidatePath("/insumos");
}
// No deja borrar una matriz que usan presupuestos: avisa en cuáles
export async function borrarApu(f: FormData) {
  const { sb } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: enMatrices } = await sb.from("apu_lines").select("apu:apus!apu_lines_apu_id_org_id_fkey(clave)").eq("sub_apu_id", id).limit(20);
  if (enMatrices?.length) {
    const claves = [...new Set(enMatrices.map((u: any) => u.apu?.clave).filter(Boolean))].join(", ");
    redirect(`/apus/${id}?error=` + encodeURIComponent(`No se puede eliminar: se usa dentro de las matrices ${claves}. Quítala de esas matrices primero.`));
  }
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
// "" o ausente = sin partida. La partida debe ser del mismo presupuesto.
const partidaId = z.preprocess(v => (v === "" || v == null ? null : v), z.string().uuid().nullable());
async function validarPartida(sb: Awaited<ReturnType<typeof w>>["sb"], partida: string | null, proyecto: string) {
  if (!partida) return;
  const { data } = await sb.from("partidas").select("id").eq("id", partida).eq("project_id", proyecto).maybeSingle();
  if (!data) throw new Error("La partida no pertenece a este presupuesto");
}
export async function actualizarConcepto(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), project_id: z.string().uuid(), cantidad: num(1e9), partida_id: partidaId.optional() }).parse(datos(f));
  if (d.partida_id !== undefined) await validarPartida(sb, d.partida_id, d.project_id);
  fail((await sb.from("budget_items").update({ cantidad: d.cantidad, ...(d.partida_id !== undefined && { partida_id: d.partida_id }) })
    .eq("id", d.id).eq("project_id", d.project_id)).error);
  revalidatePath(`/proyectos/${d.project_id}`);
}
export async function duplicarApu(f: FormData) {
  const { sb, org } = await w();
  const id = z.string().uuid().parse(f.get("id"));
  const { data: a, error } = await sb.from("apus").select("clave,descripcion,unidad,tipo,indirecto_pct,financiamiento_pct,utilidad_pct,cargos_pct,herramienta_pct,seguridad_pct").eq("id", id).single();
  fail(error);
  // Busca una clave libre: CLAVE-COPIA, CLAVE-COPIA2, ...
  const { data: usadas } = await sb.from("apus").select("clave").eq("org_id", org).like("clave", `${a!.clave}-COPIA%`);
  const set = new Set(usadas?.map(u => u.clave));
  let clave = `${a!.clave}-COPIA`; for (let n = 2; set.has(clave); n++) clave = `${a!.clave}-COPIA${n}`;
  const { data: nuevo, error: e2 } = await sb.from("apus").insert({ ...a!, clave: clave.slice(0, 40), descripcion: `${a!.descripcion} (copia)`.slice(0, DESC_APU), org_id: org }).select("id").single();
  fail(e2);
  const { data: lines } = await sb.from("apu_lines").select("insumo_id,sub_apu_id,cantidad").eq("apu_id", id);
  if (lines?.length) {
    const { error: e3 } = await sb.from("apu_lines").insert(lines.map(l => ({ ...l, apu_id: nuevo!.id, org_id: org })));
    if (e3) { await sb.from("apus").delete().eq("id", nuevo!.id); fail(e3); }
  }
  revalidatePath("/apus"); redirect(`/apus/${nuevo!.id}`);
}
export async function crearApu(f: FormData): Promise<Guardado> {
  const { sb, org } = await w();
  const d = z.object({ clave: txt(40), descripcion: txt(DESC_APU), unidad: txt(20), tipo: z.enum(["concepto", "basico", "cuadrilla"]).default("concepto") }).parse(datos(f));
  const { data, error } = await sb.from("apus").insert({ ...d, org_id: org }).select("id").single();
  if (error) return { error: msg(error.message) };
  revalidatePath("/apus"); return { ir: `/apus/${data.id}` };
}
// Edita clave, descripción, unidad y tipo. No deja cambiar el tipo si rompería su uso actual.
export async function editarApu(f: FormData) {
  const { sb } = await w();
  const { id, ...d } = z.object({ id: z.string().uuid(), clave: txt(40), descripcion: txt(DESC_APU), unidad: txt(20), tipo: z.enum(["concepto", "basico", "cuadrilla"]) }).parse(datos(f));
  const volver = (m: string) => redirect(`/apus/${id}?editar=1&error=` + encodeURIComponent(m));
  const { data: antes } = await sb.from("apus").select("tipo").eq("id", id).single();
  if (antes && antes.tipo !== d.tipo) {
    if (antes.tipo === "concepto") {        // un concepto en presupuestos no puede volverse básico/cuadrilla
      const { data: usos } = await sb.from("budget_items").select("projects(nombre)").eq("apu_id", id).limit(20);
      if (usos?.length) volver(`No se puede cambiar el tipo: se usa como concepto en los presupuestos ${[...new Set(usos.map((u: any) => u.projects?.nombre).filter(Boolean))].join(", ")}.`);
    }
    if (antes.tipo !== "concepto") {        // un básico/cuadrilla usado dentro de otras matrices no puede volverse concepto
      const { data: usos } = await sb.from("apu_lines").select("apu:apus!apu_lines_apu_id_org_id_fkey(clave)").eq("sub_apu_id", id).limit(20);
      if (usos?.length && d.tipo === "concepto") volver(`No se puede cambiar a concepto: se usa dentro de las matrices ${[...new Set(usos.map((u: any) => u.apu?.clave).filter(Boolean))].join(", ")}.`);
    }
  }
  // En una cuadrilla no se cobran herramienta ni seguridad (se cobran en la matriz que la usa)
  const { error } = await sb.from("apus").update(d.tipo === "cuadrilla" ? { ...d, herramienta_pct: 0, seguridad_pct: 0 } : d).eq("id", id);
  if (error) volver(msg(error.message));
  revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout");
  redirect(`/apus/${id}`);
}
export async function actualizarPct(f: FormData) {
  const { sb } = await w();
  const p = z.object({ id: z.string().uuid(), indirecto_pct: num(100), financiamiento_pct: num(100), utilidad_pct: num(100), cargos_pct: num(100), herramienta_pct: num(100), seguridad_pct: num(100) }).partial({ indirecto_pct: true, financiamiento_pct: true, utilidad_pct: true, cargos_pct: true }).parse(datos(f));
  const { id, ...rest } = p;
  fail((await sb.from("apus").update(rest).eq("id", id)).error);
  revalidatePath(`/apus/${id}`);
}
// Pone la misma ganancia en los trabajos de la obra que la tienen en 0 %. Los que ya tienen una no se tocan.
export async function ponerGanancia(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ project_id: z.string().uuid(), utilidad_pct: z.coerce.number().positive().max(100) }).parse(datos(f));
  const ids = [...await sinGanancia(sb, d.project_id)];
  for (let i = 0; i < ids.length; i += 100) fail((await sb.from("apus").update({ utilidad_pct: d.utilidad_pct }).eq("org_id", org).eq("utilidad_pct", 0).in("id", ids.slice(i, i + 100))).error);
  revalidatePath("/proyectos", "layout"); revalidatePath("/apus", "layout"); revalidatePath("/");
}
export async function agregarLinea(f: FormData) {
  const { sb, org } = await w();
  // El buscador manda el texto "CLAVE — descripción (unidad)"; se toma la clave
  // Las matrices básicas y cuadrillas terminan en " · Básico" / " · Cuadrilla"
  const { insumo, ...d } = z.object({ apu_id: z.string().uuid(), insumo: txt(400), cantidad: num(1e6) }).parse(datos(f));
  const clave = insumo.split(" — ")[0].trim();
  const esMatriz = / · (Básico|Cuadrilla)$/.test(insumo);
  const { data: r } = esMatriz
    ? await sb.from("apus").select("id").eq("org_id", org).eq("clave", clave).in("tipo", ["basico", "cuadrilla"]).maybeSingle()
    : await sb.from("insumos").select("id").eq("org_id", org).eq("clave", clave).maybeSingle();
  if (!r) redirect(`/apus/${d.apu_id}?error=` + encodeURIComponent(`No existe ${esMatriz ? "una matriz básica o cuadrilla" : "un insumo"} con la clave "${clave.slice(0, 40)}". Elígelo de la lista.`));
  const { error } = await sb.from("apu_lines").insert({ ...d, ...(esMatriz ? { sub_apu_id: r.id } : { insumo_id: r.id }), org_id: org });
  if (error) redirect(`/apus/${d.apu_id}?error=` + encodeURIComponent(error.message));
  revalidatePath(`/apus/${d.apu_id}`);
}
export async function borrar(f: FormData) {
  const { sb } = await w();
  const d = z.object({ tabla: z.enum(["insumos", "apus", "apu_lines", "projects", "budget_items", "partidas"]), id: z.string().uuid(), volver: z.string().regex(/^\/(?!\/)/) }).parse(datos(f));
  fail((await sb.from(d.tabla).delete().eq("id", d.id)).error);
  revalidatePath(d.volver.split("?")[0]);
  redirect(d.volver); // si se borró la página actual (presupuesto), regresa a la lista en vez de un 404
}

export async function crearProyecto(f: FormData): Promise<Guardado> {
  const { sb, org } = await w();
  const d = z.object({ nombre: txt(200), cliente: z.string().trim().max(200).default("") }).parse(datos(f));
  const { data, error } = await sb.from("projects").insert({ nombre: d.nombre, cliente: d.cliente || null, org_id: org }).select("id").single();
  if (error) return { error: msg(error.message) };
  revalidatePath("/"); return { ir: `/proyectos/${data.id}` };
}
// Agrega un trabajo a la obra. Si es nuevo, le crea su matriz con clave automática (T-001, T-002…) para ponerle precio después.
export async function agregarTrabajo(f: FormData): Promise<Guardado> {
  const { sb, org } = await w();
  const d = z.object({ project_id: z.string().uuid(), apu_id: z.string().uuid().optional(), descripcion: txt(DESC_APU).optional(), unidad: txt(20).optional(), otra: z.string().trim().max(20).optional(), cantidad: num(1e9), partida_id: partidaId.optional() }).safeParse(datos(f));
  if (!d.success) return { error: "Falta un dato. Revisa la descripción, la unidad y la cantidad." };
  const { project_id, cantidad, descripcion } = d.data, unidad = d.data.unidad === "otra" ? d.data.otra : d.data.unidad, partida_id = d.data.partida_id ?? null;
  await validarPartida(sb, partida_id, project_id);
  let apu = d.data.apu_id, nueva: string | undefined;
  if (!apu) {
    if (!descripcion || !unidad) return { error: "Escribe qué se va a hacer y en qué se mide." };
    // Si ya hay uno con la misma descripción y unidad se usa ese, para no repetirlo
    const { data: igual } = await sb.from("apus").select("id").eq("org_id", org).eq("tipo", "concepto").eq("unidad", unidad).ilike("descripcion", descripcion.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle();
    apu = igual?.id;
    // Los porcentajes (indirectos, utilidad…) se copian de otro trabajo de esta obra; en el primero, 3 % de herramienta y 2 % de seguridad, como al cargar un catálogo
    const { data: hermano } = await sb.from("budget_items").select("apus(indirecto_pct,financiamiento_pct,utilidad_pct,cargos_pct,herramienta_pct,seguridad_pct)").eq("project_id", project_id).order("orden", { ascending: false }).limit(1).maybeSingle();
    for (let intento = 0; !apu && intento < 3; intento++) {
      const { data: usadas } = await sb.from("apus").select("clave").eq("org_id", org).like("clave", "T-%").limit(5000);
      const max = Math.max(0, ...(usadas ?? []).map(u => Number(u.clave.slice(2))).filter(n => Number.isInteger(n)));
      const { data, error } = await sb.from("apus").insert({ herramienta_pct: 3, seguridad_pct: 2, ...(hermano?.apus as object | undefined), org_id: org, tipo: "concepto", clave: `T-${String(max + 1 + intento).padStart(3, "0")}`, descripcion, unidad }).select("id").single();
      if (error && !/duplicate key/i.test(error.message)) return { error: msg(error.message) };
      apu = nueva = data?.id; // si otra persona tomó la clave al mismo tiempo, se intenta con la siguiente
    }
    if (!apu) return { error: "No se pudo agregar. Vuelve a intentarlo." };
  }
  const { error } = await sb.from("budget_items").insert({ project_id, apu_id: apu, cantidad, partida_id, org_id: org });
  if (error) {
    if (nueva) await sb.from("apus").delete().eq("id", nueva); // no deja una matriz suelta
    return { error: error.message.includes("presupuesto_entregado") ? "Esta obra ya está entregada. Para agregar trabajos, primero reábrela en el paso Entregar." : msg(error.message) };
  }
  revalidatePath("/proyectos", "layout"); revalidatePath("/apus");
  return d.data.apu_id ? {} : { ir: `/apus/${apu}?obra=${project_id}` };
}
// Datos del encabezado del presupuesto
const opcional = (max: number) => z.preprocess(v => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
export async function editarProyecto(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), nombre: txt(200), cliente: opcional(200), ubicacion: opcional(300),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), iva_pct: num(100), notas: opcional(3000) }).parse(datos(f));
  const { id, ...cambios } = d;
  fail((await sb.from("projects").update(cambios).eq("id", id)).error);
  revalidatePath(`/proyectos/${id}`); revalidatePath("/proyectos");
  redirect(`/proyectos/${id}`);
}
// ---------- Partidas del presupuesto ----------
export async function crearPartida(f: FormData) {
  const { sb, org } = await w();
  const d = z.object({ project_id: z.string().uuid(), nombre: txt(200) }).parse(datos(f));
  const { data: ultima } = await sb.from("partidas").select("orden").eq("project_id", d.project_id).order("orden", { ascending: false }).limit(1).maybeSingle();
  fail((await sb.from("partidas").insert({ ...d, org_id: org, orden: (ultima?.orden ?? 0) + 1 })).error);
  revalidatePath(`/proyectos/${d.project_id}`);
}
export async function editarPartida(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), project_id: z.string().uuid(), nombre: txt(200) }).parse(datos(f));
  fail((await sb.from("partidas").update({ nombre: d.nombre }).eq("id", d.id).eq("project_id", d.project_id)).error);
  revalidatePath(`/proyectos/${d.project_id}`);
  redirect(`/proyectos/${d.project_id}`);
}
// Sube o baja una partida y renumera todas (1, 2, 3…)
export async function moverPartida(f: FormData) {
  const { sb } = await w();
  const d = z.object({ id: z.string().uuid(), project_id: z.string().uuid(), dir: z.enum(["arriba", "abajo"]) }).parse(datos(f));
  const { data: ps, error } = await sb.from("partidas").select("id").eq("project_id", d.project_id).order("orden").order("nombre");
  fail(error);
  const ids = (ps ?? []).map(p => p.id), i = ids.indexOf(d.id), j = d.dir === "arriba" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  const res = await Promise.all(ids.map((pid, k) => sb.from("partidas").update({ orden: k + 1 }).eq("id", pid)));
  fail(res.find(r => r.error)?.error ?? null);
  revalidatePath(`/proyectos/${d.project_id}`);
}

// ---------- Importación de catálogos (Excel / CSV) ----------
type Resumen = { nuevos: number; actualizados: number; omitidos: number; errores: string[] };
const MAX_IMPORT = 5000;

// Insumos: { clave, descripcion, unidad, tipo, precio, fsr? }. modo "actualizar" sobrescribe las claves que ya existen; "saltar" las deja igual.
export async function importarInsumos(filas: unknown[], modo: "actualizar" | "saltar"): Promise<Resumen> {
  const { sb, org } = await w();
  const r: Resumen = { nuevos: 0, actualizados: 0, omitidos: 0, errores: [] };
  if (!Array.isArray(filas) || filas.length > MAX_IMPORT) return { ...r, errores: [`Máximo ${MAX_IMPORT} filas por archivo.`] };
  const validas: z.infer<typeof insumoSchema>[] = [];
  const vistas = new Set<string>();
  filas.forEach((f, i) => {
    const p = insumoSchema.safeParse(f);
    if (!p.success) { r.errores.push(`Fila ${i + 2}: ${p.error.issues.map(x => `${x.path.join(".") || "dato"} inválido`).join(", ")}`); return; }
    if (vistas.has(p.data.clave)) { r.errores.push(`Fila ${i + 2}: la clave ${p.data.clave} se repite en el archivo`); return; }
    vistas.add(p.data.clave); validas.push(p.data);
  });
  const { data: existentes } = await sb.from("insumos").select("clave").eq("org_id", org).in("clave", validas.map(v => v.clave).slice(0, MAX_IMPORT));
  const ya = new Set(existentes?.map(e => e.clave));
  const aGuardar = validas.filter(v => modo === "actualizar" || !ya.has(v.clave));
  r.omitidos = validas.length - aGuardar.length;
  for (let i = 0; i < aGuardar.length; i += 500) {
    const lote = aGuardar.slice(i, i + 500).map(v => ({ ...v, org_id: org }));
    const { error } = await sb.from("insumos").upsert(lote, { onConflict: "org_id,clave" });
    if (error) { r.errores.push(`No se pudo guardar un bloque de filas: ${error.message}`); continue; }
    lote.forEach(v => ya.has(v.clave) ? r.actualizados++ : r.nuevos++);
  }
  revalidatePath("/insumos"); revalidatePath("/apus", "layout");
  return r;
}

// Matrices: una fila por renglón { matriz_clave, matriz_descripcion, matriz_unidad, matriz_tipo?, clave (insumo, básico o cuadrilla), cantidad }
const filaMatriz = z.object({ matriz_clave: txt(40), matriz_descripcion: txt(DESC_APU), matriz_unidad: txt(20), matriz_tipo: z.enum(["concepto", "basico", "cuadrilla"]).default("concepto"),
  clave: z.string().trim().max(40).default(""), cantidad: z.preprocess(v => v === "" || v == null ? undefined : v, z.coerce.number().min(0).max(1e6).optional()) });
export async function importarMatrices(filas: unknown[], modo: "actualizar" | "saltar"): Promise<Resumen> {
  const { sb, org } = await w();
  const r: Resumen = { nuevos: 0, actualizados: 0, omitidos: 0, errores: [] };
  if (!Array.isArray(filas) || filas.length > MAX_IMPORT) return { ...r, errores: [`Máximo ${MAX_IMPORT} filas por archivo.`] };
  type M = { clave: string; descripcion: string; unidad: string; tipo: string; lineas: { clave: string; cantidad: number; fila: number }[] };
  const mats = new Map<string, M>();
  filas.forEach((f, i) => {
    const p = filaMatriz.safeParse(f);
    if (!p.success) { r.errores.push(`Fila ${i + 2}: ${p.error.issues.map(x => `${x.path.join(".") || "dato"} inválido`).join(", ")}`); return; }
    const d = p.data;
    const m = mats.get(d.matriz_clave) ?? { clave: d.matriz_clave, descripcion: d.matriz_descripcion, unidad: d.matriz_unidad, tipo: d.matriz_tipo, lineas: [] };
    mats.set(d.matriz_clave, m);
    if (d.clave) {
      if (d.cantidad === undefined) r.errores.push(`Fila ${i + 2}: falta la cantidad de ${d.clave}`);
      else m.lineas.push({ clave: d.clave, cantidad: d.cantidad, fila: i + 2 });
    }
  });
  // Matrices existentes; las que se van a crear o reemplazar
  const { data: exist } = await sb.from("apus").select("id,clave,tipo").eq("org_id", org).in("clave", [...mats.keys()]);
  const yaApu = new Map(exist?.map(e => [e.clave, e]));
  const trabajar = [...mats.values()].filter(m => modo === "actualizar" || !yaApu.has(m.clave));
  r.omitidos = mats.size - trabajar.length;
  if (!trabajar.length) return r;
  const { data: guardadas, error } = await sb.from("apus")
    .upsert(trabajar.map(m => ({ org_id: org, clave: m.clave, descripcion: m.descripcion, unidad: m.unidad, tipo: m.tipo })), { onConflict: "org_id,clave" })
    .select("id,clave,tipo");
  if (error) return { ...r, errores: [...r.errores, `No se pudieron guardar las matrices: ${error.message}`] };
  const idDe = new Map(guardadas!.map(g => [g.clave, g]));
  // Catálogo para resolver claves: insumos primero, luego básicos/cuadrillas
  const { data: ins } = await sb.from("insumos").select("id,clave").eq("org_id", org).limit(10000);
  const { data: subs } = await sb.from("apus").select("id,clave,tipo").eq("org_id", org).in("tipo", ["basico", "cuadrilla"]).limit(10000);
  const insId = new Map(ins?.map(i => [i.clave, i.id])), subId = new Map(subs?.map(s => [s.clave, s.id]));
  // Primero básicos y cuadrillas, para que los conceptos que los usan ya los encuentren completos
  const orden = [...trabajar].sort((a, b) => (a.tipo === "concepto" ? 1 : 0) - (b.tipo === "concepto" ? 1 : 0));
  for (const m of orden) {
    const g = idDe.get(m.clave)!;
    if (yaApu.has(m.clave)) await sb.from("apu_lines").delete().eq("apu_id", g.id);   // se reemplazan sus renglones
    const lineas = m.lineas.flatMap((l): Record<string, string | number>[] => {
      if (insId.has(l.clave)) return [{ org_id: org, apu_id: g.id, insumo_id: insId.get(l.clave)!, cantidad: l.cantidad }];
      if (subId.has(l.clave) && l.clave !== m.clave) return [{ org_id: org, apu_id: g.id, sub_apu_id: subId.get(l.clave)!, cantidad: l.cantidad }];
      r.errores.push(`Fila ${l.fila}: la clave ${l.clave} no existe en insumos ni en básicos/cuadrillas (matriz ${m.clave})`); return [];
    });
    if (lineas.length) {
      const { error: e } = await sb.from("apu_lines").insert(lineas);
      if (e) r.errores.push(`Matriz ${m.clave}: ${e.message}`);
    }
    yaApu.has(m.clave) ? r.actualizados++ : r.nuevos++;
  }
  revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout");
  return r;
}

// ---------- Análisis con IA ----------
// Todas estas funciones atrapan sus errores: el usuario siempre recibe "qué pasó" y "qué hacer", nunca un error técnico.
export type RenglonIA = { clave: string; descripcion: string; unidad: string; tipo: string; esMatriz: boolean; precio: number; cantidad: number; justificacion: string };
// Uso del plan gratuito de Gemini hoy (null con Claude o si falta la migración 0003)
export type UsoIA = { usadas: number; limite: number; agotado: boolean } | null;
type Falla = { ok: false; error: string; ayuda?: string };
export type ResultadoIA = ({ ok: true; renglones: RenglonIA[]; faltantes: { descripcion: string; unidad: string; tipo: string; cantidad: number }[]; notas: string; sugerencias: string[] } | Falla) & { uso?: UsoIA };
const SIN_PERMISO: Falla = { ok: false, error: "No tienes permiso para editar matrices.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición, o vuelve a iniciar sesión." };
const FALLA_GENERAL: Falla = { ok: false, error: "No se pudo completar la operación.", ayuda: "Recarga la página y vuelve a intentar. Si se repite, avisa al desarrollador: el detalle quedó registrado en el servidor." };

export async function usoIA(): Promise<UsoIA> {
  try {
    const { sb, org } = await ctx();
    const { proveedorIA, limiteDiarioIA } = await import("@/lib/ia");
    if (!org || proveedorIA() !== "gemini") return null;
    const { data, error } = await sb.rpc("ia_uso_hoy", { p_org: org });
    if (error) { console.error("[IA] uso diario:", error.message); return null; }
    const fila = (Array.isArray(data) ? data[0] : data) as { solicitudes?: number; agotado?: boolean } | null;
    return { usadas: Number(fila?.solicitudes ?? 0), limite: limiteDiarioIA(), agotado: Boolean(fila?.agotado) };
  } catch (e) { console.error("[IA] uso diario:", e); return null; } // sin contador la página sigue funcionando
}
// Catálogo que ve la IA: insumos (mano de obra ya con FSR) + básicos y cuadrillas con su costo directo
async function catalogoParaIA(sb: Awaited<ReturnType<typeof ctx>>["sb"], apuId: string, tipo: string) {
  const [{ data: ins, error: e1 }, { data: subs, error: e2 }] = await Promise.all([
    sb.from("insumos").select("clave,descripcion,unidad,tipo,precio,fsr").order("clave").limit(3000),
    sb.from("apus").select("id,clave,descripcion,unidad,tipo").in("tipo", ["basico", "cuadrilla"]).neq("id", apuId).order("clave").limit(500)]);
  fail(e1 ?? e2);
  const cds = await Promise.all((subs ?? []).map(s => sb.rpc("apu_costo_directo", { p_apu: s.id })));
  return [
    ...(ins ?? []).filter(i => tipo !== "cuadrilla" || i.tipo === "mano_obra")
      .map(i => ({ clave: i.clave, descripcion: i.descripcion, unidad: i.unidad, tipo: i.tipo, esMatriz: false, precio: Number(i.precio) * (i.tipo === "mano_obra" ? Number(i.fsr ?? 1) : 1) })),
    ...(tipo === "cuadrilla" ? [] : (subs ?? []).map((s, k) => ({ clave: s.clave, descripcion: s.descripcion, unidad: s.unidad, tipo: s.tipo, esMatriz: true, precio: Number(cds[k].data ?? 0) }))),
  ];
}
export async function proponerApu(apuId: string, indicaciones: string): Promise<ResultadoIA> {
  let c: Awaited<ReturnType<typeof w>>;
  try { c = await w(); } catch { return SIN_PERMISO; }
  const { sb, org } = c;
  const id = z.string().uuid().safeParse(apuId);
  if (!id.success) return { ok: false, error: "No se reconoció la matriz.", ayuda: "Recarga la página y vuelve a intentar." };
  let antes: UsoIA = null;
  try {
    const { data: a, error } = await sb.from("apus").select("clave,descripcion,unidad,tipo").eq("id", id.data).maybeSingle();
    fail(error);
    if (!a) return { ok: false, error: "No se encontró la matriz.", ayuda: "Puede que otra persona la haya borrado. Regresa a «Matrices de APU» y ábrela de nuevo." };
    const catalogo = await catalogoParaIA(sb, id.data, a.tipo);
    if (!catalogo.length) return { ok: false, error: "Tu catálogo de insumos está vacío.", ayuda: "Agrega insumos en «Insumos» o impórtalos en «Importar» y vuelve a intentar." };
    const { proponerConIA, mensajeErrorIA, proveedorIA, CuotaAgotada } = await import("@/lib/ia");
    const gemini = proveedorIA() === "gemini";
    antes = await usoIA();
    if (antes?.agotado) { const m = mensajeErrorIA(new CuotaAgotada()); return { ok: false, error: m.titulo, ayuda: m.ayuda, uso: antes }; }
    // Registra la solicitud en el contador diario; si falla, el análisis sigue
    const registrar = async (agotado: boolean) => {
      if (gemini) { const { error } = await sb.rpc("ia_registrar", { p_org: org, p_agotado: agotado }); if (error) console.error("[IA] registrar uso:", error.message); }
      return usoIA();
    };
    let p;
    try { p = await proponerConIA(a, catalogo, String(indicaciones ?? "").slice(0, 1000)); }
    catch (e) {
      console.error("[IA] propuesta:", e);
      const m = mensajeErrorIA(e);
      return { ok: false, error: m.titulo, ayuda: m.ayuda, uso: e instanceof CuotaAgotada ? await registrar(true) : antes };
    }
    const uso = await registrar(false);
    const porClave = new Map(catalogo.map(c => [c.clave, c]));
    const renglones: RenglonIA[] = [], faltantes = [...p.faltantes];
    for (const r of p.renglones) {
      const c = porClave.get(r.clave.trim());
      if (!c) { faltantes.push({ descripcion: `${r.clave} (clave que no existe en tu catálogo)`, unidad: "", tipo: "material", cantidad: r.cantidad }); continue; }
      if (!(r.cantidad > 0) || r.cantidad > 1e6) continue;
      renglones.push({ ...c, cantidad: Number(r.cantidad.toFixed(6)), justificacion: r.justificacion });
    }
    const sugerencias = p.sugerencias.map(x => x.trim().slice(0, 80)).filter(Boolean).slice(0, 4);
    return { ok: true, renglones, faltantes, notas: p.notas, sugerencias, uso };
  } catch (e) {
    console.error("[IA] proponerApu:", e);
    return { ...FALLA_GENERAL, error: "No se pudo preparar el análisis.", uso: antes };
  }
}
// Agrega a la matriz los renglones que el usuario dejó marcados (ya revisados)
export async function aceptarPropuesta(apuId: string, renglones: { clave: string; esMatriz: boolean; cantidad: number }[]): Promise<{ ok: true } | Falla> {
  let c: Awaited<ReturnType<typeof w>>;
  try { c = await w(); } catch { return SIN_PERMISO; }
  const { sb, org } = c;
  const id = z.string().uuid().safeParse(apuId);
  const rs = z.array(z.object({ clave: txt(40), esMatriz: z.boolean(), cantidad: num(1e6) })).max(200).safeParse(renglones);
  if (!id.success || !rs.success) return { ok: false, error: "Alguna cantidad no es válida.", ayuda: "Revisa que todas las cantidades sean números mayores a 0 y vuelve a presionar «Agregar»." };
  try {
    const [{ data: ins, error: e1 }, { data: subs, error: e2 }] = await Promise.all([
      sb.from("insumos").select("id,clave").eq("org_id", org).in("clave", rs.data.filter(r => !r.esMatriz).map(r => r.clave)),
      sb.from("apus").select("id,clave").eq("org_id", org).in("tipo", ["basico", "cuadrilla"]).in("clave", rs.data.filter(r => r.esMatriz).map(r => r.clave))]);
    fail(e1 ?? e2);
    const insId = new Map(ins?.map(i => [i.clave, i.id])), subId = new Map(subs?.map(s => [s.clave, s.id]));
    const lineas = rs.data.flatMap((r): Record<string, string | number>[] => {
      const ref = r.esMatriz ? subId.get(r.clave) : insId.get(r.clave);
      return ref && ref !== id.data ? [{ org_id: org, apu_id: id.data, cantidad: r.cantidad, [r.esMatriz ? "sub_apu_id" : "insumo_id"]: ref }] : [];
    });
    if (!lineas.length) return { ok: false, error: "No hay renglones válidos para agregar.", ayuda: "Puede que esos insumos se hayan borrado o cambiado de clave. Genera la propuesta de nuevo." };
    const { error } = await sb.from("apu_lines").insert(lineas);
    if (error) {
      console.error("[IA] aceptarPropuesta:", error.message);
      if (/sí misma|ciclo/i.test(error.message)) return { ok: false, error: "Un renglón haría que la matriz se use a sí misma.", ayuda: "Desmarca el básico o la cuadrilla que contiene a esta matriz y vuelve a presionar «Agregar»." };
      return { ...FALLA_GENERAL, error: "No se pudieron guardar los renglones." };
    }
    revalidatePath(`/apus/${id.data}`);
    return { ok: true };
  } catch (e) {
    console.error("[IA] aceptarPropuesta:", e);
    return { ...FALLA_GENERAL, error: "No se pudieron guardar los renglones." };
  }
}
// Da de alta en el catálogo un insumo que la IA marcó como faltante (clave automática) y lo devuelve como renglón de la propuesta
const PREFIJO: Record<string, string> = { material: "MAT", mano_obra: "MO", maquinaria: "MAQ", herramienta: "HER", subcontrato: "SUB" };
export async function agregarFaltante(entrada: { descripcion: string; unidad: string; tipo: string; precio: number; cantidad: number }): Promise<{ ok: true; renglon: RenglonIA } | Falla> {
  let c: Awaited<ReturnType<typeof w>>;
  try { c = await w(); } catch { return { ...SIN_PERMISO, error: "No tienes permiso para agregar insumos." }; }
  const { sb, org } = c;
  const d = z.object({ descripcion: txt(), unidad: txt(20), tipo: z.enum(["material", "mano_obra", "maquinaria", "herramienta", "subcontrato"]), precio: num(), cantidad: num(1e6) }).safeParse(entrada);
  if (!d.success) {
    const campo = d.error.issues[0]?.path[0];
    const que = campo === "precio" ? "el precio (un número mayor o igual a 0)" : campo === "unidad" ? "la unidad (ej. pza, m, kg)" : campo === "descripcion" ? "la descripción" : "los datos";
    return { ok: false, error: `Falta o no es válido ${que}.`, ayuda: "Corrígelo y vuelve a presionar «Agregar al catálogo»." };
  }
  const v = d.data, pre = PREFIJO[v.tipo];
  try {
    // ¿Ya existe uno igual? Se reutiliza en lugar de duplicarlo
    const { data: igual } = await sb.from("insumos").select("clave,descripcion,unidad,tipo,precio,fsr").eq("org_id", org).ilike("descripcion", v.descripcion.replace(/[%_\\]/g, "\\$&")).eq("unidad", v.unidad).limit(1).maybeSingle();
    let ins = igual;
    for (let intento = 0; !ins && intento < 3; intento++) {
      const { data: usadas } = await sb.from("insumos").select("clave").eq("org_id", org).ilike("clave", `${pre}-%`).limit(5000);
      const max = Math.max(0, ...(usadas ?? []).map(u => Number(u.clave.slice(pre.length + 1))).filter(n => Number.isInteger(n)));
      const clave = `${pre}-${String(max + 1 + intento).padStart(3, "0")}`;
      const { data, error } = await sb.from("insumos").insert({ org_id: org, clave, descripcion: v.descripcion, unidad: v.unidad, tipo: v.tipo, precio: v.precio, fsr: 1 })
        .select("clave,descripcion,unidad,tipo,precio,fsr").single();
      if (error && !/duplicate key/i.test(error.message)) throw new Error(error.message);
      ins = data; // si otra persona tomó la clave al mismo tiempo, se intenta con la siguiente
    }
    if (!ins) return { ...FALLA_GENERAL, error: "No se pudo crear el insumo." };
    revalidatePath("/insumos");
    const precio = Number(ins.precio) * (ins.tipo === "mano_obra" ? Number(ins.fsr ?? 1) : 1);
    return { ok: true, renglon: { clave: ins.clave, descripcion: ins.descripcion, unidad: ins.unidad, tipo: ins.tipo, esMatriz: false, precio, cantidad: v.cantidad,
      justificacion: igual ? "Ya estaba en tu catálogo con esta descripción; se usa ese." : "Agregado a tu catálogo desde la propuesta de la IA." } };
  } catch (e) {
    console.error("[IA] agregarFaltante:", e);
    return { ...FALLA_GENERAL, error: "No se pudo crear el insumo." };
  }
}

// ---------- Actualización de precios de golpe ----------
type ResultadoPrecios = { ok: true; n: number; total: number } | Falla;
const FALLA_PRECIOS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar precios.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  precios_cambiaron: { ok: false, error: "No se cambió ningún precio: alguien modificó el catálogo mientras revisabas la lista.", ayuda: "Recarga la página y vuelve a hacerlo con los precios de ahora." },
  ya_deshecho: { ok: false, error: "Esta actualización ya se había deshecho.", ayuda: "Recarga la página para ver el historial al día." },
  no_es_el_ultimo: { ok: false, error: "Solo se puede deshacer la última actualización.", ayuda: "Recarga la página: hay una más reciente que debes deshacer primero." },
};
const fallaPrecios = (donde: string, m: string): Falla => {
  const conocida = Object.keys(FALLA_PRECIOS).find(x => m.includes(x));
  if (conocida) return FALLA_PRECIOS[conocida];
  console.error(`[Precios] ${donde}:`, m);
  if (/could not find the function|does not exist/i.test(m)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre la migración 0006_precios.sql en Supabase y vuelve a intentar." };
  return { ...FALLA_GENERAL, error: "No se cambió ningún precio." };
};
const recalcular = () => { revalidatePath("/insumos", "layout"); revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout"); };

export async function aplicarPrecios(motivo: string, cambios: { id: string; antes: number; despues: number }[]): Promise<ResultadoPrecios> {
  const c = await ctx(); // fuera del try: si la sesión venció, manda a iniciar sesión
  try {
    if (!c.org || !c.canWrite) return FALLA_PRECIOS.sin_permiso;
    if (cambios?.length > 10000) return { ok: false, error: "Son demasiados precios a la vez.", ayuda: "El máximo es 10,000. Filtra por tipo y hazlo en partes." };
    const d = z.object({ motivo: txt(200), cambios: z.array(z.object({ id: z.string().uuid(), antes: num(1e10), despues: num().positive() })).min(1).max(10000) }).safeParse({ motivo, cambios });
    if (!d.success) return { ok: false, error: "La lista de precios tiene un dato no válido.", ayuda: "Revisa que todos los precios nuevos sean mayores a cero." };
    const { data, error } = await c.sb.rpc("aplicar_precios", { p_org: c.org, p_motivo: d.data.motivo, p_cambios: d.data.cambios });
    if (error) return fallaPrecios("aplicar", error.message);
    recalcular();
    return { ok: true, n: Number(data), total: d.data.cambios.length };
  } catch (e) { return fallaPrecios("aplicar", e instanceof Error ? e.message : String(e)); }
}
export async function deshacerPrecios(id: string): Promise<ResultadoPrecios> {
  const c = await ctx(); // fuera del try: si la sesión venció, manda a iniciar sesión
  try {
    if (!c.org || !c.canWrite) return FALLA_PRECIOS.sin_permiso;
    const { data: a } = await c.sb.from("ajustes_precios").select("n").eq("id", z.string().uuid().parse(id)).maybeSingle();
    const { data, error } = await c.sb.rpc("deshacer_precios", { p_id: id });
    if (error) return fallaPrecios("deshacer", error.message);
    recalcular();
    return { ok: true, n: Number(data), total: Number(a?.n ?? data) };
  } catch (e) { return fallaPrecios("deshacer", e instanceof Error ? e.message : String(e)); }
}

// ---------- Factor de salario real ----------
const FALLA_FSR: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar el FSR.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  salarios_cambiaron: { ok: false, error: "No se cambió ningún FSR: alguien modificó un salario mientras revisabas.", ayuda: "Recarga la página y vuelve a hacerlo con los salarios de ahora." },
  ya_deshecho: { ok: false, error: "Este cálculo ya se había deshecho.", ayuda: "Recarga la página para ver el historial al día." },
  no_es_el_ultimo: { ok: false, error: "Solo se puede deshacer el último cálculo.", ayuda: "Recarga la página: hay uno más reciente que debes deshacer primero." },
};
const fallaFsr = (donde: string, e: { code?: string; message: string }): Falla => {
  const conocida = Object.keys(FALLA_FSR).find(x => e.message.includes(x));
  if (conocida) return FALLA_FSR[conocida];
  console.error(`[FSR] ${donde}:`, e.message);
  if (faltaMigracion(e)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0010_fsr.sql en el editor SQL de Supabase y vuelve a intentar." };
  return { ...FALLA_GENERAL, error: "No se cambió ningún FSR." };
};
const dias = num(365);
const datosFsr = z.object({ anio: z.number().int().min(2023).max(2100), zona: z.enum(["general", "frontera"]), salario_minimo: num(1e5).positive(), uma: num(1e5).positive(), prima_riesgo: num(15),
  aguinaldo: dias, vacaciones: dias, prima_vacacional: num(500), descanso: dias, festivos: dias, costumbre: dias, otros: dias });
// El factor se calcula aquí, no se recibe de la pantalla. La base comprueba que salario y factor sigan como el usuario los vio.
export async function aplicarFsr(entrada: DatosFsr, trabajadores: { id: string; precio: number; fsr: number }[]): Promise<{ ok: true; n: number } | Falla> {
  const c = await ctx(); // fuera del try: si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLA_FSR.sin_permiso;
  const d = datosFsr.safeParse(entrada), t = z.array(z.object({ id: z.string().uuid(), precio: num().positive(), fsr: num(5) })).min(1).max(5000).safeParse(trabajadores);
  if (!d.success || !t.success) return { ok: false, error: "Uno de los datos no es válido.", ayuda: "Revisa que no falte ningún número y que los días no pasen de 365." };
  const cambios = t.data.map(x => ({ id: x.id, precio: x.precio, antes: x.fsr, despues: calcularFsr(x.precio, d.data).fsr }));
  if (cambios.some(x => !(x.despues >= 1 && x.despues <= 5))) return { ok: false, error: "Con estos datos el factor no es válido.", ayuda: "Revisa los días no trabajados: son demasiados." };
  const { data, error } = await c.sb.rpc("aplicar_fsr", { p_org: c.org, p_datos: d.data, p_cambios: cambios });
  if (error) return fallaFsr("aplicar", error);
  recalcular();
  return { ok: true, n: Number(data) };
}
export async function deshacerFsr(id: string): Promise<{ ok: true; n: number } | Falla> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return FALLA_FSR.sin_permiso;
  const u = z.string().uuid().safeParse(id);
  if (!u.success) return FALLA_GENERAL;
  const { data, error } = await c.sb.rpc("deshacer_fsr", { p_id: u.data });
  if (error) return fallaFsr("deshacer", error);
  recalcular();
  return { ok: true, n: Number(data) };
}

// ---------- Presupuesto entregado ----------
const FALLA_ENTREGA: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para entregar o reabrir presupuestos.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  ya_entregado: { ok: false, error: "Este presupuesto ya estaba marcado como entregado.", ayuda: "Recarga la página para verlo al día." },
  sin_conceptos: { ok: false, error: "El presupuesto no tiene conceptos.", ayuda: "Agrega al menos uno antes de entregarlo." },
  tiene_estimaciones: { ok: false, error: "No se puede reabrir: esta obra ya tiene estimaciones.", ayuda: "Se cobraron con estos precios. Para reabrirlo tendrías que eliminar primero sus estimaciones." },
  presupuesto_cambio: { ok: false, error: "No se marcó: un precio o una cantidad cambió en este momento.", ayuda: "Recarga la página, revisa el total y vuelve a intentar." },
};
const fallaEntrega = (donde: string, e: { code?: string; message: string }): Falla => {
  const conocida = Object.keys(FALLA_ENTREGA).find(x => e.message.includes(x));
  if (conocida) return FALLA_ENTREGA[conocida];
  console.error(`[Entrega] ${donde}:`, e.message);
  if (faltaMigracion(e)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre la migración 0007_entregas.sql en Supabase y vuelve a intentar." };
  return { ...FALLA_GENERAL, error: "No se guardó el cambio." };
};
const comoError = (e: unknown) => ({ message: e instanceof Error ? e.message : String(e) });

export async function entregarPresupuesto(id: string): Promise<{ ok: true } | Falla> {
  const c = await ctx();
  if (!c.canWrite) return FALLA_ENTREGA.sin_permiso;
  try {
    const pid = z.string().uuid().parse(id);
    const [presupuesto, explosion] = await Promise.all([calcularPresupuesto(c.sb, pid), calcularExplosion(c.sb, pid)]);
    if (!presupuesto?.conceptos.length || !explosion) return FALLA_ENTREGA.sin_conceptos;
    const { error } = await c.sb.rpc("entregar_presupuesto", { p_project: pid, p_datos: { presupuesto, explosion } });
    if (error) return fallaEntrega("entregar", error);
    revalidatePath("/proyectos", "layout");
    return { ok: true };
  } catch (e) { return fallaEntrega("entregar", comoError(e)); }
}
export async function reabrirPresupuesto(id: string): Promise<{ ok: true } | Falla> {
  const c = await ctx();
  if (!c.canWrite) return FALLA_ENTREGA.sin_permiso;
  try {
    const { data, error } = await c.sb.from("entregas").update({ reabierto_at: new Date().toISOString() }).eq("project_id", z.string().uuid().parse(id)).is("reabierto_at", null).select("id");
    if (error) return fallaEntrega("reabrir", error);
    revalidatePath("/proyectos", "layout");
    return data.length ? { ok: true } : { ok: false, error: "Este presupuesto ya estaba abierto.", ayuda: "Recarga la página para verlo al día." };
  } catch (e) { return fallaEntrega("reabrir", comoError(e)); }
}

// ---------- Presupuesto a partir de un catálogo de licitación ----------
// La IA busca qué conceptos corresponden a matrices que ya existen. Solo sugiere: el usuario decide en la vista previa.
export async function parecidasIA(conceptos: { descripcion: string; unidad: string }[]): Promise<({ ok: true; parejas: { n: number; matriz: MatrizCat }[] } | Falla) & { uso?: UsoIA }> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return SIN_PERMISO;
  const OTRA = "Vuelve a intentarlo, o continúa sin esta ayuda: los conceptos se crean como matrices nuevas.";
  const d = z.array(z.object({ descripcion: txt(DESC_APU), unidad: txt(20) })).min(1).max(300).safeParse(conceptos);
  if (!d.success) return { ok: false, error: "No se pudo leer la lista de conceptos.", ayuda: "Vuelve a subir el catálogo." };
  let uso: UsoIA = null;
  try {
    // Una matriz sin renglones no tiene precio que reutilizar
    const [todasM, vacias] = await Promise.all([
      todas<MatrizCat>((a, b) => c.sb.from("apus").select("id,clave,descripcion,unidad,tipo").eq("org_id", c.org!).eq("tipo", "concepto").order("clave").range(a, b)),
      todas<{ apu_id: string }>((a, b) => c.sb.from("apu_lines").select("apu_id").eq("org_id", c.org!).order("id").range(a, b))]);
    const con = new Set(vacias.map(l => l.apu_id)), unidades = new Set(d.data.map(x => unidadBase(x.unidad)));
    const matrices = todasM.filter(m => con.has(m.id) && unidades.has(unidadBase(m.unidad))).slice(0, 1000);
    if (!matrices.length) return { ok: false, error: "No tienes matrices con precio en estas unidades.", ayuda: "No hay con qué comparar. Continúa: los conceptos se crean como matrices nuevas." };
    const { buscarParecidas, mensajeErrorIA, proveedorIA, CuotaAgotada } = await import("@/lib/ia");
    uso = await usoIA();
    const sinCuota = { ok: false as const, error: new CuotaAgotada().titulo, ayuda: "Se reinicia en la madrugada. Mientras, continúa sin esta ayuda: los conceptos se crean como matrices nuevas." };
    if (uso?.agotado) return { ...sinCuota, uso };
    const registrar = async (agotado: boolean) => {
      if (proveedorIA() === "gemini") { const { error } = await c.sb.rpc("ia_registrar", { p_org: c.org, p_agotado: agotado }); if (error) console.error("[IA] registrar uso:", error.message); }
      return usoIA();
    };
    let r;
    try { r = await buscarParecidas(d.data, matrices); }
    catch (e) {
      console.error("[IA] parecidas:", e);
      if (e instanceof CuotaAgotada) return { ...sinCuota, uso: await registrar(true) };
      const m = mensajeErrorIA(e);
      return { ok: false, error: m.titulo.replace("analizar este concepto", "comparar los conceptos").replace("al generar el análisis", "al comparar los conceptos"), ayuda: OTRA, uso };
    }
    uso = await registrar(false);
    // Lo que respondió se comprueba: la clave existe, la unidad es la misma y no se repite el concepto
    const porClave = new Map(matrices.map(m => [m.clave, m])), vistos = new Set<number>();
    const parejas = r.flatMap(({ n, clave }) => {
      const m = porClave.get(clave.trim()), x = d.data[n - 1];
      if (!m || !x || vistos.has(n) || !mismaUnidad(m.unidad, x.unidad)) return [];
      vistos.add(n); return [{ n: n - 1, matriz: m }];
    });
    return { ok: true, parejas, uso };
  } catch (e) { console.error("[catálogo] parecidas:", e); return { ...FALLA_GENERAL, error: "No se pudieron comparar los conceptos.", ayuda: OTRA, uso }; }
}

const pctCatalogo = z.object({ indirecto_pct: num(100), financiamiento_pct: num(100), utilidad_pct: num(100), cargos_pct: num(100), herramienta_pct: num(100), seguridad_pct: num(100) });
const datosCatalogo = z.object({ nombre: txt(200), cliente: z.string().trim().max(200), pct: pctCatalogo, partidas: z.array(txt(200)).max(MAX_CONCEPTOS),
  nuevas: z.array(z.object({ clave: txt(40), descripcion: txt(DESC_APU), unidad: txt(20) })).max(MAX_CONCEPTOS),
  conceptos: z.array(z.object({ apu_id: z.string().uuid().optional(), clave: txt(40).optional(), cantidad: num(9e9), partida: z.number().int().min(1).nullable(),
    clave_cliente: z.string().trim().max(40), descripcion_cliente: txt(DESC_APU) })
    .refine(x => !!x.apu_id !== !!x.clave)).min(1).max(MAX_CONCEPTOS) });
export type DatosCatalogo = z.input<typeof datosCatalogo>;
export async function crearDesdeCatalogo(entrada: DatosCatalogo): Promise<{ ok: true; id: string } | Falla> {
  const c = await ctx(); // fuera del try: si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return { ...SIN_PERMISO, error: "No tienes permiso para crear presupuestos." };
  const d = datosCatalogo.safeParse(entrada);
  if (!d.success) {
    const [campo, i] = d.error.issues[0]?.path ?? [];
    if (campo === "nombre") return { ok: false, error: "Falta el nombre de la obra.", ayuda: "Escríbelo arriba y vuelve a intentar." };
    if (campo === "pct") return { ok: false, error: "Un porcentaje no es válido.", ayuda: "Deben ser números entre 0 y 100." };
    return { ok: false, error: `Hay un dato no válido en ${typeof i === "number" ? `el elemento ${i + 1} de ${String(campo)}` : "el catálogo"}.`, ayuda: "Revisa el archivo y vuelve a subirlo." };
  }
  // Con la función de la 0008 se crearía sin las claves del cliente y nadie lo notaría
  if ((await c.sb.from("budget_items").select("clave_cliente").limit(1)).error?.code === "42703")
    return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0009_claves_cliente.sql en el editor SQL de Supabase y vuelve a intentar." };
  const { data, error } = await c.sb.rpc("crear_presupuesto", { p_org: c.org, p_datos: d.data });
  if (error) {
    console.error("[catálogo] crear:", error.message);
    if (faltaMigracion(error)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0008_catalogo.sql en el editor SQL de Supabase y vuelve a intentar." };
    const repetida = error.message.match(/clave_repetida:(.*)/)?.[1];
    if (repetida) return { ok: false, error: `Alguien acaba de crear una matriz con la clave ${repetida}.`, ayuda: "Recarga la página y vuelve a subir el catálogo: la app le pondrá otra clave." };
    if (error.message.includes("matriz_no_disponible")) return { ok: false, error: "Una de las matrices elegidas ya no existe.", ayuda: "Alguien la borró o la cambió. Recarga la página y vuelve a subir el catálogo." };
    return { ...FALLA_GENERAL, error: "No se pudo crear el presupuesto. No se guardó nada." };
  }
  revalidatePath("/proyectos"); revalidatePath("/apus");
  return { ok: true, id: String(data) };
}

// Borra las matrices sin renglones que ningún presupuesto ni matriz usa. La base vuelve a comprobarlo antes de borrar.
export async function borrarVacias(ids: string[]): Promise<{ ok: true; n: number } | Falla> {
  const c = await ctx();
  if (!c.org || !c.canWrite) return SIN_PERMISO;
  const d = z.array(z.string().uuid()).min(1).max(5000).safeParse(ids);
  if (!d.success) return FALLA_GENERAL;
  const { data, error } = await c.sb.rpc("borrar_apus_vacias", { p_org: c.org, p_ids: d.data });
  if (error) { console.error("[matrices] vacías:", error.message); return { ...FALLA_GENERAL, error: "No se pudieron eliminar las matrices vacías." }; }
  revalidatePath("/apus");
  return { ok: true, n: Number(data) };
}
