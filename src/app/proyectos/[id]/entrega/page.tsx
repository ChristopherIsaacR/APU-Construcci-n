import { Bajar } from "@/components/Bajar";
import Link from "@/components/Navegacion";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { importeConLetra, mxn } from "@/lib/fmt";
import { cargarPasos } from "@/lib/cargarPasos";
import { cargarMembretes } from "@/lib/membretes";
import { fechaEntrega } from "@/lib/entrega";
import { sinGanancia } from "@/lib/ganancia";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { Entregar } from "@/components/Entregar";
import { IconAlert, IconCheck } from "@/components/icons";

export default async function Entrega({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { sb, canWrite } = await ctx();
  const [x, membretes, ceros] = await Promise.all([cargarPasos(sb, id, canWrite), cargarMembretes(sb), sinGanancia(sb, id)]);
  if (!x) notFound();
  const { p, pasos } = x, { proyecto, conceptos, entrega } = p, base = `/proyectos/${id}`;
  const sinG = new Set(conceptos.filter(c => c.pu > 0 && ceros.has(c.apu_id)).map(c => c.apu_id)).size;
  const revisar = [...pasos.filter(s => ["/analisis", "/indirectos", "/programa"].includes(s.ruta)).map(s => ({ texto: s.facil, detalle: s.detalle, hecho: s.hecho, href: base + s.ruta, urge: s.ruta === "/analisis" })),
    { texto: "Tu ganancia", detalle: sinG ? `${sinG === 1 ? "A 1 trabajo le falta" : `A ${sinG} trabajos les falta`}. Cobrarías solo lo que cuestan.` : "Ya está incluida en los precios.", hecho: !sinG, href: `${base}/analisis`, urge: true },
    { texto: "Datos del cliente", detalle: proyecto.cliente ? [proyecto.cliente, proyecto.ubicacion].filter(Boolean).join(", ") : "Falta el nombre del cliente. Sale en el PDF.", hecho: !!proyecto.cliente, href: `${base}?editar=1`, urge: true }];

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-bold">Entrega al cliente</h1>
      <p className="text-sm text-slate-600 max-w-2xl">Al marcarlo como entregado se guardan los precios de hoy: ya no cambian aunque actualices insumos o matrices.</p></div>
    {!conceptos.length ? <p>Este presupuesto aún no tiene trabajos. Agrégalos primero para poder entregarlo.</p> : <>
      <section aria-label="Total del presupuesto" className="bg-white border border-line rounded-md p-4 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-slate-600">Total con IVA</p><p className="text-3xl font-bold text-navy tabular-nums">{mxn(p.total)}</p><p className="text-xs text-slate-600">({importeConLetra(p.total)})</p></div>
        <div className="flex flex-wrap gap-2"><ElegirEmpresa href={`${base}/imprimir`} texto="Descargar PDF" membretes={membretes} /><Bajar href={`${base}/excel`}>Descargar Excel</Bajar></div></section>
      {entrega ? <div role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-start gap-2 max-w-2xl"><span className="text-green-700 shrink-0 mt-0.5"><IconCheck /></span><span><b className="text-green-900">Entregado el {fechaEntrega(entrega.created_at)}.</b> Ya puedes cobrar avances en el paso Cobrar. Para cambiar algo, primero reábrelo.</span></p>
        {canWrite && <Entregar id={id} reabrir total={mxn(p.total)} />}</div>
      : <><section className="space-y-2"><h2 className="font-bold text-lg">Antes de entregar</h2>
          <ul className="bg-white border border-line rounded-md divide-y divide-line">{revisar.map(r => <li key={r.texto} className="flex items-start gap-3 p-3">
            <span className={`shrink-0 mt-0.5 ${r.hecho ? "text-green-700" : r.urge ? "text-amber-700" : "text-slate-400"}`}>{r.hecho ? <IconCheck /> : r.urge ? <IconAlert /> : <span className="block w-4 text-center" aria-hidden="true">–</span>}</span>
            <div className="min-w-0 flex-1"><b className="font-medium">{r.texto}</b><p className="text-sm text-slate-600 break-words">{r.detalle}</p></div>
            {!r.hecho && canWrite && <Link className="btn2 text-sm shrink-0" href={r.href}>{r.urge ? "Completar" : "Abrir"}</Link>}</li>)}</ul></section>
        {canWrite && <Entregar id={id} total={mxn(p.total)} enCero={conceptos.filter(c => !(c.importe > 0)).map(c => c.clave)} />}</>}</>}
  </div>;
}
