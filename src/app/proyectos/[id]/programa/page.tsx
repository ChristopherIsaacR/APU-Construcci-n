import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { cargarMembretes } from "@/lib/membretes";
import { cargarPresupuesto } from "@/lib/presupuesto";
import type { DatosPrograma } from "@/lib/programa";
import { ProgramaObra } from "@/components/ProgramaObra";

export default async function Programa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const [p, membretes, { data, error }] = await Promise.all([cargarPresupuesto(sb, id), cargarMembretes(sb), sb.from("programas").select("datos,version").eq("project_id", id).maybeSingle()]);
  if (!p) notFound();
  if (error) console.error("[Programa] leer:", error.message);
  const guardado = data?.datos as DatosPrograma | undefined;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Programa de obra</h1><p className="font-medium">{p.proyecto.nombre}</p>
        <p className="text-sm text-slate-600 max-w-2xl">Cuándo se hace cada parte de la obra y cuánto dinero se ejecuta en cada periodo. Los importes van sin IVA.</p></div>
      <Link href={`/proyectos/${id}`} className="btn2">Volver al presupuesto</Link></div>
    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error)
        ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>0013_programa.sql</b> en el editor SQL de Supabase y recarga esta página.</p></>
        : <><b className="text-red-800">No se pudo leer el programa.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : !p.conceptos.length ? <p>Este presupuesto aún no tiene conceptos. Agrégalos primero para poder programarlos.</p>
    : !guardado && !canWrite ? <p>Este presupuesto todavía no tiene programa de obra.</p>
    : <ProgramaObra projectId={id} grupos={p.grupos} inicial={guardado ?? { inicio: "", fin: "", semana: 6, periodo: "mes", fechas: {} }} version={data?.version ?? 0} edita={canWrite} membretes={membretes} />}
  </div>;
}
