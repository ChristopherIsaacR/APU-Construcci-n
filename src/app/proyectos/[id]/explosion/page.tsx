import { Bajar } from "@/components/Bajar";
import Link from "@/components/Navegacion";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { GRUPOS } from "@/lib/analisis";
import { cantidadMx, cargarExplosion, cargos } from "@/lib/explosion";
import { cargarMembretes } from "@/lib/membretes";
import { fechaEntrega } from "@/lib/entrega";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { IconAlert } from "@/components/icons";

export default async function Explosion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await ctx();
  const [e, membretes] = await Promise.all([cargarExplosion(sb, id), cargarMembretes(sb)]);
  if (!e) notFound();
  const { proyecto: p, renglones, total, venta, vacias } = e;
  const base = `/proyectos/${id}/explosion`;
  const pct = (v: number) => `${(total ? v / total * 100 : 0).toFixed(1)}%`;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Todo lo que necesita la obra</h1>
        <p className="text-sm text-slate-600">Explosión de insumos: es como la lista de compras, con todos los materiales y la mano de obra.</p>
        {e.entrega && <p className="text-sm text-green-900 font-medium">Entregado el {fechaEntrega(e.entrega.created_at)}: usa las cantidades y los precios de ese día.</p>}</div>
      <div className="flex flex-wrap gap-2">
        {renglones.length > 0 && <><ElegirEmpresa href={`${base}/imprimir`} texto="Descargar PDF" membretes={membretes} principal />
          <Bajar href={`${base}/excel`}>Descargar para Excel</Bajar>
          <Link className="btn2" href={`/proyectos/${id}/programa/suministros`} title="Cuánto se necesita en cada periodo, según el programa de obra">Ver por periodo</Link>
          <Link className="btn2" href={`/insumos/cotizador?obra=${id}`} title="Pide y compara precios de los materiales de esta obra">Cotizar materiales</Link></>}</div>
    </div>

    {vacias.length > 0 && <div role="note" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm flex items-start gap-2">
      <span className="text-amber-700 shrink-0 mt-0.5"><IconAlert /></span>
      <p><b className="text-amber-900">Faltan insumos en esta lista.</b> {vacias.length === 1 ? "Esta matriz está vacía" : "Estas matrices están vacías"}: {vacias.join(", ")}. Agrega sus insumos para que se cuenten.</p></div>}

    {!renglones.length ? <p>{e.conceptos ? "Los conceptos de este presupuesto no tienen insumos con cantidad." : "Este presupuesto aún no tiene conceptos. Agrégalos para ver qué necesita la obra."}</p> : <>
      <dl className="bg-white border border-line rounded-md p-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 max-w-md">
        <dt className="font-bold">Costo directo de la obra</dt><dd className="text-right font-bold text-xl">{mxn(total)}</dd>
        <dt className="text-sm text-slate-600">Indirectos, utilidad y demás sobrecostos</dt><dd className="text-right text-sm text-slate-600">{mxn(venta - total)}</dd>
        <dt className="text-sm text-slate-600">Subtotal del presupuesto (sin IVA)</dt><dd className="text-right text-sm text-slate-600">{mxn(venta)}</dd></dl>

      <div className="overflow-x-auto bg-white border border-line rounded-md p-3"><table className="w-full">
        <thead><tr><th className="th">Clave</th><th className="th">Insumo</th><th className="th">Unidad</th><th className="th text-right">Cantidad total</th>
          <th className="th text-right">Precio</th><th className="th text-right">Importe</th><th className="th text-right" title="Cuánto pesa en el costo directo de la obra">% del costo</th></tr></thead>
        {GRUPOS.map(([g, titulo]) => {
          const rs = renglones.filter(r => r.tipo === g), sub = rs.reduce((s, r) => s + r.importe, 0);
          return rs.length > 0 && <tbody key={g}>
            <tr><td colSpan={7} className="pt-5 pb-1 font-bold uppercase tracking-wide">{titulo}</td></tr>
            {rs.map(r => <tr key={r.id}><td className="td whitespace-nowrap">{r.clave}</td><td className="td">{r.descripcion}</td><td className="td">{r.unidad}</td>
              <td className="td text-right font-medium">{cantidadMx(r.cantidad)}</td><td className="td text-right">{mxn(r.precio)}</td><td className="td text-right">{mxn(r.importe)}</td><td className="td text-right">{pct(r.importe)}</td></tr>)}
            <tr><td colSpan={5} className="py-1.5 pr-3 text-right text-sm">Subtotal {titulo.toLowerCase()}</td><td className="py-1.5 pr-3 text-right font-medium border-t border-navy">{mxn(sub)}</td><td className="py-1.5 pr-3 text-right text-sm border-t border-navy">{pct(sub)}</td></tr>
          </tbody>;
        })}
        <tfoot>
          {cargos(e).map(([t, v]) => <tr key={t}><td colSpan={5} className="td text-right">{t} (% de mano de obra)</td><td className="td text-right">{mxn(v)}</td><td className="td text-right">{pct(v)}</td></tr>)}
          <tr><td colSpan={5} className="pt-3 pr-3 text-right font-bold">Costo directo de la obra</td><td className="pt-3 pr-3 text-right font-bold">{mxn(total)}</td><td /></tr>
        </tfoot></table></div>
      <p className="text-sm text-slate-600">En cada grupo, arriba está lo que más cuesta: es donde más conviene negociar precio. Las cantidades ya incluyen el desperdicio capturado en cada matriz.</p>
    </>}
  </div>;
}
