import { MEDIDAS, totalGenerador, totalRenglon, type Generadores } from "@/lib/generadores";
import type { Grupo } from "@/lib/presupuesto";

const n4 = (v: number) => v < 0 ? `− ${(-v).toLocaleString("es-MX", { maximumFractionDigits: 4 })}` : v.toLocaleString("es-MX", { maximumFractionDigits: 4 });
// Números generadores para imprimir: cada concepto con sus medidas y su total
export function HojaGeneradores({ grupos, generadores, color }: { grupos: Grupo[]; generadores: Generadores; color: string }) {
  const c = "px-1.5 py-1", n = `${c} text-right whitespace-nowrap`, conFactor = Object.values(generadores).some(rs => rs.some(r => r.factor !== null)), cols = MEDIDAS.filter(k => k !== "factor" || conFactor);
  return <table className="w-full border-collapse text-[11px]"><thead><tr className="text-[10px] uppercase text-slate-600 border-b-2" style={{ borderColor: color }}><th className={`text-left ${c}`}>Ubicación</th>{cols.map(k => <th key={k} className={n}>{k}</th>)}<th className={n}>Piezas</th><th className={n}>Total</th></tr></thead>
    {grupos.flatMap(g => g.conceptos.filter(x => generadores[x.id]?.length).map(x => { const rs = generadores[x.id]; return <tbody key={x.id}>
      <tr className="bg-paper" style={{ breakAfter: "avoid" }}><td colSpan={cols.length + 3} className="px-1.5 pt-2 pb-1"><div className="text-[10px] text-slate-600 uppercase">{g.nombre}</div><div className="line-clamp-4"><b>{x.clave}</b> {x.descripcion}</div></td></tr>
      {rs.map((r, i) => <tr key={i} className="border-b border-line align-top"><td className={c}>{r.ubicacion || "Sin ubicación"}{r.resta && " (se resta)"}</td>{cols.map(k => <td key={k} className={n}>{r[k] === null ? "" : n4(r[k])}</td>)}<td className={n}>{n4(r.piezas)}</td><td className={n}>{n4(totalRenglon(r))}</td></tr>)}
      <tr className="font-bold" style={{ breakBefore: "avoid" }}><td colSpan={cols.length + 2} className={n}>Cantidad de esta estimación</td><td className={n}>{n4(totalGenerador(rs))} {x.unidad}</td></tr>
      <tr aria-hidden><td className="h-2" /></tr></tbody>; }))}</table>;
}
