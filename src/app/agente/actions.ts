"use server";
import { ctx } from "@/lib/org";
import { interpretarConsulta, mensajeErrorIA } from "@/lib/ia";
import { calcularApu, consultarHistorial, type Fila } from "@/lib/agente/herramientas";

export type Respuesta = { texto: string; filas: Fila[]; anterior: string };
export async function preguntar(prev: Respuesta, f: FormData): Promise<Respuesta> {
  const { sb, org } = await ctx();
  const q = String(f.get("pregunta") ?? "").trim().slice(0, 500);
  const no = (texto: string) => ({ texto, filas: [], anterior: prev.anterior });
  if (!org) return no("Inicia sesión para consultar.");
  if (!q) return no("Escribe tu pregunta.");
  let c;
  try { c = await interpretarConsulta(q, prev.anterior); }
  catch (e) { const m = mensajeErrorIA(e); return no(`${m.titulo} ${m.ayuda}`); }
  if (c.intencion === "otra" || !c.concepto.trim()) return no("Puedo buscar lo que ya cotizaste o calcular un concepto con precios de hoy. ¿Qué concepto te interesa?");
  const anterior = `concepto=${c.concepto}; proyecto=${c.proyecto}`;
  try {
    const r = c.intencion === "historial" ? await consultarHistorial(sb, org, c.concepto, c.proyecto) : await calcularApu(sb, org, c.concepto, c.proyecto);
    if (r.aviso) return { texto: r.aviso, filas: [], anterior };
    const donde = c.proyecto ? ` en «${c.proyecto}»` : "";
    const texto = !r.total ? `No encontré «${c.concepto}»${donde}${c.intencion === "historial" ? " en cotizaciones entregadas" : " en las matrices"}.`
      : `${c.intencion === "historial" ? "Cotizaciones entregadas" : "Cálculo de hoy"} de «${c.concepto}»${donde}: ${r.total} resultado(s)${r.total > r.filas.length ? `, muestro ${r.filas.length}` : ""}.`;
    return { texto, filas: r.filas, anterior };
  } catch (e) {
    console.error("[agente]", e);
    return no("No pude consultar la base de datos. Revisa que estén aplicadas las migraciones hasta la 0020.");
  }
}
