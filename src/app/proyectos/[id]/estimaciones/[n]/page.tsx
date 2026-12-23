import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ctx } from "@/lib/org";
import { cargarEstimaciones } from "@/lib/cargarEstimaciones";
import { cargarMembretes } from "@/lib/membretes";
import { iso, dia } from "@/lib/programa";
import { AccionesEstimacion } from "@/components/AccionesEstimacion";
import { EditorEstimacion } from "@/components/EditorEstimacion";

export default async function PaginaEstimacion({ params, searchParams }: { params: Promise<{ id: string; n: string }>; searchParams: Promise<{ guardada?: string }> }) {
  const { id, n } = await params;
  const { guardada } = await searchParams;
  const { sb, canWrite } = await ctx();
  const [x, membretes] = await Promise.all([cargarEstimaciones(sb, id), cargarMembretes(sb)]);
  if (!x) notFound();
  const { p, lista, error } = x, base = `/proyectos/${id}/estimaciones`, nueva = n === "nueva";
  if (error || !p.entrega || (nueva && !canWrite)) redirect(base); // la lista explica qué falta
  const e = lista.find(y => String(y.numero) === n), ult = lista[lista.length - 1];
  if (!nueva && !e) notFound();
  const numero = e?.numero ?? (ult?.numero ?? 0) + 1, previas = lista.filter(y => y.numero < numero);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">Estimación {numero}</h1><p className="font-medium">{p.proyecto.nombre}</p></div>
      <Link href={base} className="btn2">Volver a estimaciones</Link></div>
    {e?.pagada_at && e === ult && <div className="border-l-4 border-slate-400 bg-white p-3 text-sm flex flex-wrap items-center justify-between gap-3"><p><b>Ya está marcada como pagada, por eso no se puede cambiar.</b>{canWrite && " Para corregirla, primero quita el pago."}</p>{canWrite && <AccionesEstimacion projectId={id} id={e.id} numero={e.numero} pagada ultima />}</div>}
    <EditorEstimacion key={`${n} ${e?.pagada_at ?? ""}`} projectId={id} numero={numero} grupos={p.grupos.filter(g => g.conceptos.length)} conceptos={p.conceptos} iva={Number(p.proyecto.iva_pct)} previas={previas} membretes={membretes} recienGuardada={!!guardada}
      edita={canWrite && (nueva || (e === ult && !e?.pagada_at))} motivo={e && e !== ult ? "Ya hay una estimación después de esta, por eso no se puede cambiar." : ""}
      inicial={e ?? { de: ult ? iso(dia(ult.a) + 1) : "", a: "", cantidades: {}, generadores: {}, version: 0, condiciones: ult ? { ...ult.condiciones, retenciones: ult.condiciones.retenciones.filter(r => r.tipo === "pct") } : { anticipo_pct: 0, retenciones: [] } }} />
  </div>;
}
