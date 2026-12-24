import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { importeConLetra, mxn, TIPOS_APU } from "@/lib/fmt";
import { cargarAnalisis, GRUPOS, SOBRE } from "@/lib/analisis";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { BarraImprimir } from "@/components/Imprimir";
import { Firmas, Hoja } from "@/components/Hoja";

const n4 = (v: number) => Number(v.toFixed(4)).toLocaleString("es-MX", { maximumFractionDigits: 6 });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("apus").select("clave").eq("id", id).maybeSingle();
  return { title: `Tarjeta APU - ${data?.clave ?? "matriz"}` };
}

// Tarjeta de análisis de precio unitario, lista para imprimir o guardar como PDF
export default async function ImprimirTarjeta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ empresa?: string; obra?: string }> }) {
  const { id } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [an, ms] = await Promise.all([cargarAnalisis(sb, id, [], (await searchParams).obra), cargarMembretes(sb)]);
  if (!an) notFound();
  if (an.incompleta) return <p>Faltan precios en la lista de esta obra. Captúralos en «Precios por región».</p>;
  const m = elegirMembrete(ms, empresa, orgName);
  const { a, lineas, sub, herr, seg, cd, pu, factor, esConcepto } = an;
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  // Sobrecostos en cascada, igual que el cálculo del servidor
  let acumulado = cd;
  const cascada = SOBRE.filter(([k]) => Number(a[k]) > 0).map(([k, t]) => { const imp = acumulado * Number(a[k]) / 100; acumulado += imp; return { t, pct: Number(a[k]), imp }; });

  return (<>
    <BarraImprimir volver={`/apus/${id}`} />
    <Hoja m={m} titulo="Análisis de precio unitario" fecha={hoy} datos={<>
      <div>Clave: {a.clave} · Unidad: {a.unidad}{!esConcepto && ` · ${TIPOS_APU[a.tipo]}`}</div><div>Concepto: {a.descripcion}</div></>}>

      {!lineas.length ? <p>Esta matriz no tiene insumos.</p> :
      <table className="w-full border-collapse">
        <thead><tr className="text-[10px] uppercase text-slate-600 border-b-2" style={{ borderColor: m.color }}><th className="text-left px-1.5 py-1">Clave</th><th className="text-left px-1.5 py-1">Descripción</th>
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

      {/* Firmas a la izquierda de los totales: así caben en la misma hoja */}
      <div className="sin-corte mt-4 grid grid-cols-[1fr_24rem] gap-10 items-end">
      <Firmas apiladas firmas={[{ titulo: "Elaboró", detalle: m.nombre }, { titulo: "Recibido", detalle: <>Nombre y firma<div className="mt-3 text-left">Fecha: ______ / ______ / __________</div></> }]} />
      <table className="w-full"><tbody>
        {Number(a.herramienta_pct) > 0 && <tr><td className="py-0.5">Herramienta menor ({n4(Number(a.herramienta_pct))}% de M.O.)</td><td className="py-0.5 text-right">{mxn(herr)}</td></tr>}
        {Number(a.seguridad_pct) > 0 && <tr><td className="py-0.5">Equipo de seguridad ({n4(Number(a.seguridad_pct))}% de M.O.)</td><td className="py-0.5 text-right">{mxn(seg)}</td></tr>}
        <tr className="border-t-2 border-ink font-bold"><td className="py-1">Costo directo</td><td className="py-1 text-right">{mxn(cd)}</td></tr>
        {esConcepto && <>
          {cascada.map(c => <tr key={c.t}><td className="py-0.5">{c.t} ({n4(c.pct)}%)</td><td className="py-0.5 text-right">{mxn(c.imp)}</td></tr>)}
          {cascada.length > 0 && <tr className="text-slate-600"><td className="py-0.5">Factor de sobrecosto</td><td className="py-0.5 text-right">× {factor.toFixed(4)}</td></tr>}
          <tr className="border-t-2 border-ink text-[14px] font-bold"><td className="py-1">Precio unitario</td><td className="py-1 text-right">{mxn(pu)}</td></tr>
          <tr><td colSpan={2} className="text-right text-[11px]">({importeConLetra(pu)})</td></tr></>}
      </tbody></table></div>
    </Hoja></>);
}
