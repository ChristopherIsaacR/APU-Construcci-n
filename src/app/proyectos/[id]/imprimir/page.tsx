import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { importeConLetra, mxn } from "@/lib/fmt";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { BarraImprimir, Membrete } from "@/components/Imprimir";

const n4 = (v: number) => Number(v.toFixed(4)).toLocaleString("es-MX", { maximumFractionDigits: 4 });
const fechaMx = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

// El título del documento es el nombre que propone el navegador para el PDF
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Presupuesto - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirPresupuesto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, orgName } = await ctx();
  const d = await cargarPresupuesto(sb, id);
  if (!d) notFound();
  const { proyecto: p, grupos, subtotal, iva, total } = d;
  const numerada = grupos.some(g => g.id); // con partidas: 1, 1.1, 1.2…

  return (<>
    <BarraImprimir volver={`/proyectos/${id}`} />
    <article className="hoja bg-white border border-line p-8 max-w-[216mm] mx-auto text-[12px] leading-snug">
      <Membrete empresa={orgName} titulo="Presupuesto" derecha={fechaMx(p.fecha)} />

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 mb-4">
        <dt className="font-bold">Obra:</dt><dd>{p.nombre}</dd>
        {p.cliente && <><dt className="font-bold">Cliente:</dt><dd>{p.cliente}</dd></>}
        {p.ubicacion && <><dt className="font-bold">Ubicación:</dt><dd>{p.ubicacion}</dd></>}
      </dl>

      <table className="w-full border-collapse">
        <thead><tr className="bg-ink text-white">
          {numerada && <th className="text-left px-1.5 py-1 w-10">No.</th>}
          <th className="text-left px-1.5 py-1">Clave</th><th className="text-left px-1.5 py-1">Concepto</th><th className="text-left px-1.5 py-1">Unidad</th>
          <th className="text-right px-1.5 py-1">Cantidad</th><th className="text-right px-1.5 py-1">P. unitario</th><th className="text-right px-1.5 py-1">Importe</th></tr></thead>
        {grupos.filter(g => g.conceptos.length).map((g, gi) => <tbody key={g.id ?? "sin"}>
          {numerada && <tr className="bg-paper sin-corte"><td className="px-1.5 py-1 font-bold">{g.id ? gi + 1 : ""}</td>
            <td colSpan={6} className="px-1.5 py-1 font-bold uppercase">{g.nombre}</td></tr>}
          {g.conceptos.map((c, ci) => <tr key={c.id} className="border-b border-line align-top">
            {numerada && <td className="px-1.5 py-1">{g.id ? `${gi + 1}.${ci + 1}` : ci + 1}</td>}
            <td className="px-1.5 py-1 whitespace-nowrap">{c.clave}</td><td className="px-1.5 py-1">{c.descripcion}</td><td className="px-1.5 py-1">{c.unidad}</td>
            <td className="px-1.5 py-1 text-right">{n4(c.cantidad)}</td><td className="px-1.5 py-1 text-right whitespace-nowrap">{mxn(c.pu)}</td>
            <td className="px-1.5 py-1 text-right whitespace-nowrap">{mxn(c.importe)}</td></tr>)}
          {numerada && <tr className="sin-corte"><td colSpan={6} className="px-1.5 py-1 text-right font-medium">Subtotal {g.nombre}</td>
            <td className="px-1.5 py-1 text-right font-bold border-t-2 border-ink whitespace-nowrap">{mxn(g.subtotal)}</td></tr>}
        </tbody>)}
      </table>

      {/* Resumen y totales */}
      <div className="sin-corte mt-6 grid grid-cols-2 gap-6 items-start">
        {numerada ? <table className="w-full"><caption className="text-left font-bold mb-1">Resumen por partida</caption><tbody>
          {grupos.filter(g => g.conceptos.length).map((g, gi) => <tr key={g.id ?? "sin"} className="border-b border-line">
            <td className="py-0.5 pr-2">{g.id ? `${gi + 1}. ` : ""}{g.nombre}</td><td className="py-0.5 text-right whitespace-nowrap">{mxn(g.subtotal)}</td></tr>)}
        </tbody></table> : <div />}
        <table className="w-full"><tbody>
          <tr><td className="py-0.5">Subtotal</td><td className="py-0.5 text-right">{mxn(subtotal)}</td></tr>
          <tr><td className="py-0.5">IVA {n4(Number(p.iva_pct))}%</td><td className="py-0.5 text-right">{mxn(iva)}</td></tr>
          <tr className="border-t-2 border-ink text-[14px] font-bold"><td className="py-1">Total</td><td className="py-1 text-right">{mxn(total)}</td></tr>
          <tr><td colSpan={2} className="text-right text-[11px]">({importeConLetra(total)})</td></tr>
        </tbody></table>
      </div>

      {p.notas && <section className="sin-corte mt-6"><h2 className="font-bold mb-1">Notas y condiciones</h2><p className="whitespace-pre-line">{p.notas}</p></section>}

      <div className="sin-corte mt-14 grid grid-cols-2 gap-16 text-center">
        <div className="border-t border-ink pt-1">Elaboró<div className="text-slate-600">{orgName}</div></div>
        <div className="border-t border-ink pt-1">Autorizó<div className="text-slate-600">{p.cliente ?? "Cliente"}</div></div>
      </div>
    </article></>);
}
