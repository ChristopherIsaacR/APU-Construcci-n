import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { faltaMigracion } from "@/lib/entrega";
import { cargarEstimaciones } from "@/lib/cargarEstimaciones";
import { calcularEstimaciones, programadoAl } from "@/lib/estimaciones";
import { corta, dia, type DatosPrograma } from "@/lib/programa";
import { AccionesEstimacion } from "@/components/AccionesEstimacion";
import { IconPlus } from "@/components/icons";

export default async function Estimaciones({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const [x, { data: prog }] = await Promise.all([cargarEstimaciones(sb, id), sb.from("programas").select("datos").eq("project_id", id).maybeSingle()]);
  if (!x) notFound();
  const { p, lista, error } = x, base = `/proyectos/${id}/estimaciones`;
  if (error) console.error("[Estimaciones] leer:", error.message);
  const rs = calcularEstimaciones(p.conceptos, Number(p.proyecto.iva_pct), lista), u = rs[rs.length - 1], ult = lista[lista.length - 1];
  const programado = ult && prog ? programadoAl(p.conceptos, prog.datos as DatosPrograma, ult.a) : null;
  const cobrado = rs.reduce((s, r, i) => s + (lista[i].pagada_at ? r.neto : 0), 0), dif = u && programado !== null ? u.acumulado.importe - programado : 0;
  const dato = (q: string, v: string, nota?: string) => <div><dt className="text-sm text-slate-600">{q}</dt><dd className="font-bold text-lg">{v}</dd>{nota && <dd className="text-xs text-slate-600">{nota}</dd>}</div>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Estimaciones</h1><p className="font-medium">{p.proyecto.nombre}</p>
        <p className="text-sm text-slate-600 max-w-2xl">Lo que le cobras al cliente conforme avanza la obra, con los precios que ya le entregaste.</p></div>
      <Link href={`/proyectos/${id}`} className="btn2">Volver al presupuesto</Link></div>
    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error) || error.code === "42703"
        ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>{error.code === "42703" ? "0015_generadores.sql" : "0014_estimaciones.sql"}</b> en el editor SQL de Supabase y recarga esta página.</p></>
        : <><b className="text-red-800">No se pudieron leer las estimaciones.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : !p.entrega ? <div className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm"><b>Primero marca el presupuesto como entregado.</b><p>Así se guardan los precios que aceptó el cliente y todas las estimaciones se cobran con esos mismos precios. El botón está en <Link className="underline" href={`/proyectos/${id}`}>el presupuesto</Link>.</p></div>
    : <>
      {u && <section className="bg-white border-l-4 border-hard p-4 space-y-3"><dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {dato("Contrato, sin IVA", mxn(u.contrato))}{dato("Ejecutado, sin IVA", mxn(u.acumulado.importe), `${u.avance.toFixed(1)} % del contrato`)}
          {dato("Ya te pagaron", mxn(cobrado), `de ${mxn(u.acumulado.neto)} estimado, con IVA y descuentos`)}{u.anticipo > 0 && dato("Anticipo por descontar", mxn(u.porAmortizar), `de ${mxn(u.anticipo)}, sin IVA`)}</dl>
        <p className="text-sm border-t border-line pt-2">{programado === null ? <>{prog ? "Hay conceptos sin fecha en el programa" : "Aún no hay programa de obra"}, así que no se puede saber si vas a tiempo. <Link className="underline" href={`/proyectos/${id}/programa`}>Abrir el programa</Link></>
          : <>Según el programa, al {corta(dia(ult.a), true)} debías llevar {mxn(programado)}. {Math.abs(dif) < u.contrato * 0.005 ? <b>Vas a tiempo.</b> : dif < 0 ? <b className="text-red-800">Vas atrasado por {mxn(-dif)}.</b> : <b className="text-green-800">Vas adelantado por {mxn(dif)}.</b>}</>}</p></section>}
      {canWrite && (u?.terminada ? <p className="text-sm">Ya se estimó toda la obra.</p> : <Link href={`${base}/nueva`} className="btn inline-flex items-center gap-1.5"><IconPlus />{u ? `Hacer la estimación ${ult.numero + 1}` : "Hacer la primera estimación"}</Link>)}
      {lista.length > 0 && <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full text-sm"><thead><tr><th className="th">No.</th><th className="th">Periodo</th><th className="th text-right">Ejecutado</th><th className="th text-right">A cobrar</th><th className="th pl-4">Estado</th><th className="th" /></tr></thead>
        <tbody>{lista.map((e, i) => <tr key={e.id}><td className="td"><Link className="underline font-medium" href={`${base}/${e.numero}`}>{e.numero}</Link></td><td className="td whitespace-nowrap">{corta(dia(e.de))} a {corta(dia(e.a), true)}</td>
          <td className="td text-right">{mxn(rs[i].importe)}</td><td className="td text-right font-medium">{mxn(rs[i].neto)}</td><td className="td pl-4">{e.pagada_at ? <span className="text-green-800">Pagada el {corta(dia(e.pagada_at), true)}</span> : "Por cobrar"}</td>
          <td className="td"><div className="flex flex-wrap justify-end gap-2"><Link className="btn2" href={`${base}/${e.numero}`}>Abrir</Link>{canWrite && <AccionesEstimacion projectId={id} id={e.id} numero={e.numero} pagada={!!e.pagada_at} ultima={e === ult} />}</div></td></tr>)}</tbody></table></div>}
      {lista.length > 0 && canWrite && <p className="text-sm text-slate-600">Solo se puede cambiar o eliminar la última, porque las demás dependen de las anteriores. Mientras haya estimaciones, el presupuesto no se puede reabrir.</p>}
    </>}
  </div>;
}
