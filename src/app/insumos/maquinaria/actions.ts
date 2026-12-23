"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { calcularMaq, type DatosMaq, type Persona } from "@/lib/maquinaria";

type Falla = { ok: false; error: string; ayuda?: string };
const FALLAS: Record<string, Falla> = {
  sin_permiso: { ok: false, error: "No tienes permiso para cambiar la maquinaria.", ayuda: "Pide a un administrador de tu empresa que te dé permiso de edición." },
  clave_repetida: { ok: false, error: "Ya existe un insumo con esa clave.", ayuda: "Escribe otra clave, por ejemplo MAQ-002." },
  maquina_cambio: { ok: false, error: "No se guardó nada: alguien cambió esta máquina mientras la calculabas.", ayuda: "Recarga la página y vuelve a revisarla." },
  costo_cambio: { ok: false, error: "No se guardó nada: el salario del operador cambió mientras calculabas.", ayuda: "Recarga la página para usar el salario de ahora." },
};
const n = (max = 1e10) => z.number().min(0).max(max), idOpcional = z.union([z.literal(""), z.string().uuid()]);
const esquema = z.object({ modo: z.enum(["propia", "rentada"]), valor: n(), rescate: n(99), anios: n(100), horas_anio: n(8760), interes: n(100), seguro: n(100), mantenimiento: n(1000),
  llantas: n(), llantas_horas: n(1e6), piezas: n(), piezas_horas: n(1e6), renta_dia: n(), energia: z.enum(["diesel", "gasolina", "electrica", "ninguna"]), hp: n(1e5), factor: n(100), consumo: n(1e5), precio_energia: n(1e5),
  aceite_litros: n(1e4), aceite_horas: n(1e5), aceite_extra: n(1e3), precio_aceite: n(1e5), horas_turno: n(24), operador: idOpcional, ayudante: idOpcional });

// id null = máquina nueva. costo y antes: lo que vio el usuario; el costo se vuelve a calcular con los salarios de ahora y debe coincidir.
export async function guardarMaquina(e: { id: string | null; clave: string; descripcion: string; datos: DatosMaq; costo: number; antes: number }): Promise<{ ok: true; id: string } | Falla> {
  const c = await ctx(); // si la sesión venció, manda a iniciar sesión
  if (!c.org || !c.canWrite) return FALLAS.sin_permiso;
  const m = z.object({ id: z.string().uuid().nullable(), clave: z.string().trim().min(1).max(40), descripcion: z.string().trim().min(1).max(300), antes: n(), datos: esquema }).safeParse(e);
  if (!m.success) return { ok: false, error: "Uno de los datos no es válido.", ayuda: "Revisa la clave, el nombre y que los números no sean negativos ni exagerados." };
  const d = m.data.datos, ids = [d.operador, d.ayudante].filter(Boolean);
  const falla = (donde: string, x: { code?: string; message: string }): Falla => {
    const conocida = Object.keys(FALLAS).find(k => x.message.includes(k)) ?? (x.message.includes("precios_cambiaron") ? "maquina_cambio" : x.message.includes("duplicate key") ? "clave_repetida" : "");
    if (conocida) return FALLAS[conocida];
    console.error(`[Maquinaria] ${donde}:`, x.message);
    if (faltaMigracion(x)) return { ok: false, error: "Falta un paso en la base de datos.", ayuda: "Corre el archivo 0012_maquinaria.sql en el editor SQL de Supabase y vuelve a intentar." };
    return { ok: false, error: "No se pudo guardar. Tus precios siguen como estaban.", ayuda: "Vuelve a intentarlo. Si sigue igual, avisa al desarrollador." };
  };
  let gente: Persona[] = [];
  if (ids.length) {
    const { data, error } = await c.sb.from("insumos").select("id,clave,descripcion,precio,fsr").eq("tipo", "mano_obra").in("id", ids);
    if (error) return falla("salarios", error);
    gente = (data ?? []).map(x => ({ id: x.id, clave: x.clave, descripcion: x.descripcion, real: Number(x.precio) * Number(x.fsr ?? 1), sinFsr: false }));
  }
  const r = calcularMaq(d, gente);
  if (r.falta) return { ok: false, error: r.falta };
  if (Math.abs(r.costo - e.costo) > 0.001) return FALLAS.costo_cambio;
  const { data: id, error } = await c.sb.rpc("guardar_costo_horario", { p_org: c.org, p_insumo: m.data.id, p_clave: m.data.clave, p_descripcion: m.data.descripcion, p_datos: d, p_costo: r.costo, p_antes: m.data.antes });
  if (error) return falla("guardar", error);
  revalidatePath("/insumos", "layout"); revalidatePath("/apus", "layout"); revalidatePath("/proyectos", "layout");
  return { ok: true, id: String(id) };
}
