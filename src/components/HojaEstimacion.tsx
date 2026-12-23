import { importeConLetra, mxn } from "@/lib/fmt";
import type { ResultadoEst } from "@/lib/estimaciones";
import type { Grupo } from "@/lib/presupuesto";

const n4 = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: 4 });
// Contenido de la estimación para imprimir: conceptos con avance y resumen de lo que se cobra
export function HojaEstimacion({ r, grupos, iva, anticipoPct, color }: { r: ResultadoEst; grupos: Grupo[]; iva: number; anticipoPct: number; color: string }) {
  const c = "px-1.5 py-1", n = `${c} text-right whitespace-nowrap`, filas = new Map(r.filas.map(f => [f.id, f])), a = r.acumulado;
  const linea = (t: string, x: number, y: number | null, fuerte = false) => <tr key={t} className={fuerte ? "font-bold border-t-2 border-ink" : "border-b border-line"}><td className={c}>{t}</td><td className={n}>{x < 0 ? `− ${mxn(-x)}` : mxn(x)}</td><td className={n}>{y === null ? "" : y < 0 ? `− ${mxn(-y)}` : mxn(y)}</td></tr>;
  return <>
    <table className="w-full border-collapse text-[10px]"><thead><tr className="uppercase text-slate-600 border-b-2 align-bottom" style={{ borderColor: color }}><th className={`text-left ${c}`}>Clave</th><th className={`text-left ${c}`}>Concepto</th><th className={`text-left ${c}`}>Unidad</th><th className={n}>P. unitario</th><th className={n}>Contratado</th><th className={n}>Anterior</th><th className={n}>Esta est.</th><th className={n}>Acumulado</th><th className={n}>Importe</th><th className={n}>Imp. acumulado</th></tr></thead>
      {grupos.map(g => { const fs = g.conceptos.map(x => filas.get(x.id)!).filter(f => f.acumulada > 0); return fs.length > 0 && <tbody key={g.id ?? "sin"}>
        <tr className="bg-paper sin-corte font-bold"><td colSpan={8} className={`${c} uppercase`}>{g.nombre}</td><td className={n}>{mxn(fs.reduce((s, f) => s + f.importeActual, 0))}</td><td className={n}>{mxn(fs.reduce((s, f) => s + f.importeAcumulado, 0))}</td></tr>
        {fs.map(f => <tr key={f.id} className="border-b border-line align-top"><td className={`${c} whitespace-nowrap`}>{f.clave}</td><td className={c}><div className="line-clamp-4">{f.descripcion}</div></td><td className={c}>{f.unidad}</td><td className={n}>{mxn(f.pu)}</td><td className={n}>{n4(f.cantidad)}</td><td className={n}>{n4(f.anterior)}</td><td className={`${n} font-bold`}>{n4(f.actual)}</td><td className={n}>{n4(f.acumulada)}</td><td className={n}>{mxn(f.importeActual)}</td><td className={n}>{mxn(f.importeAcumulado)}</td></tr>)}</tbody>; })}</table>
    <p className="mt-1 text-[9px] text-slate-600">Solo aparecen los conceptos con avance. Precios unitarios e importes sin IVA.</p>
    <div className="sin-corte mt-5 grid grid-cols-[1fr_1.3fr] gap-8 items-start">
      <table className="w-full"><tbody><tr className="border-b border-line"><td className={c}>Importe del contrato, sin IVA</td><td className={n}>{mxn(r.contrato)}</td></tr><tr className="border-b border-line"><td className={c}>Ejecutado a la fecha</td><td className={n}>{mxn(a.importe)}</td></tr><tr className="border-b border-line"><td className={c}>Por ejecutar</td><td className={n}>{mxn(Math.max(0, r.contrato - a.importe))}</td></tr><tr className="border-b border-line"><td className={c}>Avance</td><td className={n}>{r.avance.toFixed(2)} %</td></tr>
        {r.anticipo > 0 && <><tr className="border-b border-line"><td className={c}>Anticipo ({anticipoPct} %), sin IVA</td><td className={n}>{mxn(r.anticipo)}</td></tr><tr className="border-b border-line"><td className={c}>Anticipo por amortizar</td><td className={n}>{mxn(r.porAmortizar)}</td></tr></>}</tbody></table>
      <table className="w-full"><thead><tr className="text-[10px] uppercase text-slate-600 border-b-2" style={{ borderColor: color }}><th className={`text-left ${c}`}>Resumen</th><th className={n}>Esta estimación</th><th className={n}>Acumulado</th></tr></thead><tbody>
        {linea("Importe ejecutado", r.importe, a.importe)}{r.anticipo > 0 && linea("Amortización del anticipo", -r.amortizacion, -a.amortizacion)}{linea(`IVA ${iva} %`, r.iva, a.iva)}{linea("Total", r.total, a.importe - a.amortizacion + a.iva, true)}
        {r.retenciones.map(x => linea(`${x.nombre}${x.tipo === "pct" ? ` (${x.valor} %)` : ""}`, -x.importe, null))}{a.retenido > 0 && linea("Total de retenciones", -r.retenido, -a.retenido)}{linea("Neto a pagar", r.neto, a.neto, true)}
        <tr><td colSpan={3} className="text-right text-[11px] px-1.5">({importeConLetra(r.neto)})</td></tr></tbody></table></div></>;
}
