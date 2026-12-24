import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { faltaMigracion } from "@/lib/entrega";
import { datosVacios, type DatosIndirectos, type MatrizInd } from "@/lib/indirectos";
import { CalculadoraIndirectos, DeshacerIndirectos } from "@/components/CalculadoraIndirectos";

type Calculo = { id: string; created_at: string; pct: number; n: number; deshecho_at: string | null; datos: DatosIndirectos };
const cuando = (f: string) => new Date(f).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });

export default async function Indirectos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, org, canWrite } = await ctx();
  if (!canWrite || !org) return <p>Tu rol no permite ver ni cambiar los indirectos.</p>;
  const { data: p } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  if (!p) notFound();
  const campos = "id,created_at,pct,n,deshecho_at,datos";
  const [m, { data: hist, error }, { data: ult }, { data: entrega }] = await Promise.all([
    sb.rpc("indirectos_matrices", { p_project: id }),
    sb.from("indirectos_calculos").select(campos).eq("project_id", id).order("created_at", { ascending: false }).limit(20),
    sb.from("indirectos_calculos").select("datos").eq("org_id", org).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("entregas").select("id").eq("project_id", id).is("reabierto_at", null).maybeSingle()]);
  if (m.error?.message.includes("sin_precio")) return <p>Faltan precios en la lista de esta obra. Captúralos en «Precios por región» antes de calcular indirectos.</p>;
  const fallo = m.error ?? error, historial = (hist ?? []) as Calculo[];
  if (fallo) console.error("[Indirectos] leer:", fallo.message);
  const matrices = ((m.data ?? []) as MatrizInd[]).map(x => ({ ...x, pct: Number(x.pct), costo: Number(x.costo), importe: Number(x.importe) }));
  // Los gastos de la oficina son de la empresa: se proponen los últimos capturados, aunque sean de otra obra. Los de campo, solo los de esta.
  const vacio = datosVacios(), propio = historial[0]?.datos, general = (ult?.datos as DatosIndirectos | undefined) ?? propio;
  const datos: DatosIndirectos = { central: { ...vacio.central, ...general?.central }, cd_anual: general?.cd_anual ?? 0, meses: propio?.meses ?? 1, campo: { ...vacio.campo, ...propio?.campo }, unicos: { ...vacio.unicos, ...propio?.unicos } };
  const aplicados = historial.filter(h => h.n > 0), ultimo = aplicados.find(h => !h.deshecho_at)?.id;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Indirectos</h1><p className="font-medium">{p.nombre}</p>
        <p className="text-sm text-slate-600 max-w-2xl">Son los gastos que no se ven en ninguna matriz pero alguien tiene que pagar: la oficina, el residente, las fianzas. Aquí calculas qué porcentaje sumarle a cada concepto para recuperarlos.</p></div>
      <Link href={`/proyectos/${id}`} className="btn2">Volver al presupuesto</Link></div>
    {fallo ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(fallo)
        ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>0011_indirectos.sql</b> en el editor SQL de Supabase y recarga esta página.</p></>
        : <><b className="text-red-800">No se pudieron leer los indirectos.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : entrega ? <p className="border-l-4 border-green-700 bg-green-50 p-3 text-sm"><b>Este presupuesto está marcado como entregado.</b> Para cambiar sus indirectos, primero reábrelo.</p>
    : !matrices.length ? <p>Este presupuesto aún no tiene conceptos. Agrégalos primero: el porcentaje se calcula sobre su costo directo.</p>
    : <CalculadoraIndirectos projectId={id} matrices={matrices} inicial={datos} />}
    {!fallo && aplicados.length > 0 && <section className="space-y-2"><h2 className="text-lg font-bold">Últimos porcentajes aplicados</h2>
      <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full"><thead><tr><th className="th">Fecha</th><th className="th text-right">Indirectos</th><th className="th text-right">Conceptos</th><th className="th" /></tr></thead>
        <tbody>{aplicados.map(h => <tr key={h.id} className={h.deshecho_at ? "text-slate-500" : ""}><td className="td whitespace-nowrap">{cuando(h.created_at)}</td><td className="td text-right">{Number(h.pct)} %</td><td className="td text-right">{h.n}</td>
          <td className="td text-right">{h.deshecho_at ? "Deshecho" : h.id === ultimo && !entrega && <DeshacerIndirectos id={h.id} />}</td></tr>)}</tbody></table></div></section>}
  </div>;
}
