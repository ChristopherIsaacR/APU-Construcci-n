import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { importeConLetra, mxn, TIPOS_APU } from "@/lib/fmt";
import { cargarAnalisis, GRUPOS, SOBRE } from "@/lib/analisis";
import { BarraImprimir, Membrete } from "@/components/Imprimir";

const n4 = (v: number) => Number(v.toFixed(4)).toLocaleString("es-MX", { maximumFractionDigits: 6 });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("apus").select("clave").eq("id", id).maybeSingle();
  return { title: `Tarjeta APU - ${data?.clave ?? "matriz"}` };
}

// Tarjeta de análisis de precio unitario, lista para imprimir o guardar como PDF
export default async function ImprimirTarjeta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, orgName } = await ctx();
  const an = await cargarAnalisis(sb, id);
  if (!an) notFound();
  const { a, lineas, sub, herr, seg, cd, pu, factor, esConcepto } = an;
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  // Sobrecostos en cascada, igual que el cálculo del servidor
  let acumulado = cd;
  const cascada = SOBRE.filter(([k]) => Number(a[k]) > 0).map(([k, t]) => { const imp = acumulado * Number(a[k]) / 100; acumulado += imp; return { t, pct: Number(a[k]), imp }; });

  return (<>
    <BarraImprimir volver={`/apus/${id}`} />
    <article className="hoja bg-white border border-line p-8 max-w-[216mm] mx-auto text-[12px] leading-snug">
      <Membrete empresa={orgName} titulo="Análisis de precio unitario" derecha={hoy} />
      <dl className="grid grid-cols-[auto_1fr_auto_auto] gap-x-3 gap-y-0.5 mb-4">
        <dt className="font-bold">Clave:</dt><dd>{a.clave}</dd><dt className="font-bold">Unidad:</dt><dd>{a.unidad}</dd>
        <dt className="font-bold">Concepto:</dt><dd className="col-span-3">{a.descripcion}</dd>
        {!esConcepto && <><dt className="font-bold">Tipo:</dt><dd className="col-span-3">{TIPOS_APU[a.tipo]}</dd></>}
      </dl>

      {!lineas.length ? <p>Esta matriz no tiene insumos.</p> :
      <table className="w-full border-collapse">
        <thead><tr className="bg-ink text-white"><th className="text-left px-1.5 py-1">Clave</th><th className="text-left px-1.5 py-1">Descripción</th>
          <th className="text-left px-1.5 py-1">Unidad</th><th className="text-right px-1.5 py-1">Cantidad</th><th className="text-right px-1.5 py-1">Costo</th><th className="text-right px-1.5 py-1">Importe</th></tr></thead>
        {GRUPOS.filter(([g]) => lineas.some(l => l.grupo === g)).map(([g, titulo]) => <tbody key={g}>
          <tr className="bg-paper sin-corte"><td colSpan={6} className="px-1.5 py-1 font-bold uppercase">{titulo}</td></tr>
          {lineas.filter(l => l.grupo === g).map(l => <tr key={l.id} className="border-b border-line align-top">
            <td className="px-1.5 py-1 whitespace-nowrap">{l.clave}</td>
            <td className="px-1.5 py-1">{l.descripcion}{l.grupo === "mano_obra" && l.fsr !== undefined && l.fsr !== 1 && <span className="text-slate-600"> (salario {mxn(l.base!)} × FSR {n4(l.fsr)})</span>}</td>
            <td className="px-1.5 py-1">{l.unidad}</td><td className="px-1.5 py-1 text-right">{n4(l.cantidad)}</td>
            <td className="px-1.5 py-1 text-right whitespace-nowrap">{mxn(l.precio)}</td><td className="px-1.5 py-1 text-right whitespace-nowrap">{mxn(l.cantidad * l.precio)}</td></tr>)}
          <tr className="sin-corte"><td colSpan={5} className="px-1.5 py-1 text-right">Subtotal {titulo.toLowerCase()}</td>
            <td className="px-1.5 py-1 text-right font-medium border-t-2 border-ink whitespace-nowrap">{mxn(sub(g))}</td></tr>
        </tbody>)}
      </table>}

      <table className="sin-corte w-full max-w-sm ml-auto mt-4"><tbody>
        {Number(a.herramienta_pct) > 0 && <tr><td className="py-0.5">Herramienta menor ({n4(Number(a.herramienta_pct))}% de M.O.)</td><td className="py-0.5 text-right">{mxn(herr)}</td></tr>}
        {Number(a.seguridad_pct) > 0 && <tr><td className="py-0.5">Equipo de seguridad ({n4(Number(a.seguridad_pct))}% de M.O.)</td><td className="py-0.5 text-right">{mxn(seg)}</td></tr>}
        <tr className="border-t-2 border-ink font-bold"><td className="py-1">Costo directo</td><td className="py-1 text-right">{mxn(cd)}</td></tr>
        {esConcepto && <>
          {cascada.map(c => <tr key={c.t}><td className="py-0.5">{c.t} ({n4(c.pct)}%)</td><td className="py-0.5 text-right">{mxn(c.imp)}</td></tr>)}
          {cascada.length > 0 && <tr className="text-slate-600"><td className="py-0.5">Factor de sobrecosto</td><td className="py-0.5 text-right">× {factor.toFixed(4)}</td></tr>}
          <tr className="border-t-2 border-ink text-[14px] font-bold"><td className="py-1">Precio unitario</td><td className="py-1 text-right">{mxn(pu)}</td></tr>
          <tr><td colSpan={2} className="text-right text-[11px]">({importeConLetra(pu)})</td></tr></>}
      </tbody></table>
    </article></>);
}
