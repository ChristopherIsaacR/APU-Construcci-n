import { GRUPOS } from "@/lib/analisis";
import { cantidadMx } from "@/lib/explosion";
import { mxn } from "@/lib/fmt";
import type { Tramo } from "@/lib/programa";
import type { Suministros } from "@/lib/suministros";

const rubros = (s: Suministros) => GRUPOS.map(([g, titulo]) => ({ titulo, ...s.rubro(g) })).filter(r => r.filas.length);
// En pantalla: el dinero de cada rubro y luego la cantidad de cada insumo, con su importe debajo
export function TablaSuministros({ s, periodos }: { s: Suministros; periodos: Tramo[] }) {
  const rs = rubros(s), fija = "sticky left-0 min-w-[15rem] max-w-[20rem]", n = "td text-right whitespace-nowrap", vacio = (v: number, t: string) => v ? t : "";
  const cabeza = (t: string) => <thead><tr><th className={`th bg-white ${fija}`}>{t}</th><th className="th text-right">Total</th>{periodos.map(p => <th key={p.de} className="th text-right whitespace-nowrap pl-3">{p.nombre}</th>)}</tr></thead>;
  const dinero = (t: string, total: number, por: number[], clase = "") => <tr key={t} className={clase}><td className={`td bg-white ${fija}`}>{t}</td><td className={n}>{mxn(total)}</td>{por.map((v, i) => <td key={i} className={n}>{vacio(v, mxn(v))}</td>)}</tr>;
  return <>
    <section className="bg-white border border-line p-4 space-y-2"><h2 className="font-bold">Dinero que se necesita</h2>
      <div className="overflow-x-auto"><table className="w-full text-sm">{cabeza("Rubro")}<tbody>{rs.map(r => dinero(r.titulo, r.importe, r.importes))}{s.cargos.map(c => dinero(c.nombre, c.importe, c.importes))}{dinero("Costo directo", s.total, s.totales, "font-bold")}</tbody></table></div></section>
    {rs.map(r => <section key={r.titulo} className="bg-white border border-line p-4 space-y-2"><h2 className="font-bold">{r.titulo}</h2>
      <div className="overflow-auto max-h-[36rem]"><table className="w-full text-sm">{cabeza("Insumo")}<tbody>{r.filas.map(f => <tr key={f.id} className="align-top"><td className={`td bg-white ${fija}`}><div className="line-clamp-2" title={f.descripcion}><b className="font-medium">{f.clave}</b> {f.descripcion}</div></td>
        <td className={n}><b className="font-medium">{cantidadMx(f.cantidad)} {f.unidad}</b><div className="text-xs text-slate-600">{mxn(f.importe)}</div></td>
        {f.cantidades.map((v, i) => <td key={i} className={n}>{(v > 0 || f.importes[i] > 0) && <>{cantidadMx(v)}<div className="text-xs text-slate-600">{mxn(f.importes[i])}</div></>}</td>)}</tr>)}</tbody></table></div></section>)}</>;
}

const POR_HOJA = 7; // periodos que caben a lo ancho; los demás van en otra tabla
// Para imprimir: el resumen y un programa por rubro, cada uno en su hoja
export function HojaSuministros({ s, periodos, color }: { s: Suministros; periodos: Tramo[]; color: string }) {
  const bloques = Array.from({ length: Math.ceil(periodos.length / POR_HOJA) }, (_, i) => i * POR_HOJA), c = "px-1 py-0.5", n = `${c} text-right whitespace-nowrap`, celda = `${n} border-l border-line`;
  const suelto = (v: number) => mxn(v).replace("$", ""), pinta = { backgroundColor: `color-mix(in srgb, ${color} 18%, white)` };
  const tabla = (titulo: string, cols: string[], filas: (k: number[]) => React.ReactNode, pie: [string, number, number[]], salto: boolean) => bloques.map((b, j) => { const ps = periodos.slice(b, b + POR_HOJA), k = ps.map((_, i) => b + i);
    return <table key={titulo + b} className="w-full border-collapse text-[9px]" style={salto || j ? { breakBefore: "page" } : undefined}>
      <thead><tr><td colSpan={cols.length + 1 + ps.length} className={`${c} pb-1.5`}><b className="text-[13px]">{titulo}</b>{bloques.length > 1 && <span className="text-slate-600"> · periodos {b + 1} a {b + ps.length} de {periodos.length}</span>}</td></tr>
        <tr className="uppercase text-slate-600 border-b-2 align-bottom" style={{ borderColor: color }}>{cols.map((t, i) => <th key={t} className={i > 2 ? n : `text-left ${c}`}>{t}</th>)}<th className={n}>Importe</th>{ps.map(x => <th key={x.de} className={`${c} text-center border-l border-line w-[21mm] normal-case`}>{x.nombre}</th>)}</tr></thead>
      <tbody>{filas(k)}<tr className="sin-corte font-bold border-t-2 border-ink"><td colSpan={cols.length} className={`${c} text-right`}>{pie[0]}</td><td className={n}>{mxn(pie[1])}</td>{k.map(i => <td key={i} className={celda}>{suelto(pie[2][i])}</td>)}</tr></tbody></table>; });
  const rs = rubros(s);
  return <>
    {tabla("Resumen a costo directo", ["Rubro"], k => [...rs.map(r => ({ nombre: r.titulo as string, importe: r.importe, importes: r.importes })), ...s.cargos].map(r => <tr key={r.nombre} className="border-b border-line"><td className={c}>{r.nombre}</td><td className={n}>{mxn(r.importe)}</td>{k.map(i => <td key={i} className={celda}>{r.importes[i] > 0 && suelto(r.importes[i])}</td>)}</tr>), ["Costo directo", s.total, s.totales], false)}
    {rs.map(r => tabla(r.titulo, ["Clave", "Descripción", "Unidad", "Cantidad"], k => r.filas.map(f => <tr key={f.id} className="border-b border-line align-top"><td className={`${c} whitespace-nowrap`}>{f.clave}</td><td className={c}><div className="line-clamp-3">{f.descripcion}</div></td><td className={c}>{f.unidad}</td><td className={n}>{cantidadMx(f.cantidad)}</td><td className={n}>{mxn(f.importe)}</td>
      {k.map(i => { const hay = f.cantidades[i] > 0 || f.importes[i] > 0; return <td key={i} className={celda} style={hay ? pinta : undefined}>{hay && <><b>{cantidadMx(f.cantidades[i])}</b><div>{suelto(f.importes[i])}</div></>}</td>; })}</tr>), [`Total de ${r.titulo.toLowerCase()}`, r.importe, r.importes], true))}</>;
}
