"use client";
import { MAX_RENGLONES, MEDIDAS, medidasDe, totalGenerador, totalRenglon, type Medida, type Renglon } from "@/lib/generadores";
import type { Concepto } from "@/lib/presupuesto";
import { IconPlus, IconX } from "./icons";

export type RenglonTxt = { ubicacion: string; piezas: string; resta: boolean } & Record<Medida, string>;
const n4 = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: 4 });
export const malNumero = (v: string) => v.trim() !== "" && !(Number(v) >= 0 && Number(v) <= 1e7);
const vacio: RenglonTxt = { ubicacion: "", largo: "", ancho: "", alto: "", factor: "", piezas: "", resta: false };
export const aTexto = (r: Renglon): RenglonTxt => ({ ubicacion: r.ubicacion, resta: r.resta, piezas: String(r.piezas), ...(Object.fromEntries(MEDIDAS.map(k => [k, r[k] === null ? "" : String(r[k])])) as Record<Medida, string>) });

// Lo que se escribió → renglones listos para guardar. Los que están en blanco no cuentan; sin piezas es una.
export function leerMedidas(rs: RenglonTxt[]) {
  const usados = rs.filter(r => r.ubicacion.trim() || r.piezas.trim() || MEDIDAS.some(k => r[k].trim()));
  const mal = usados.some(r => malNumero(r.piezas) || MEDIDAS.some(k => malNumero(r[k])));
  const num = (v: string) => malNumero(v) ? 0 : Number(v);
  const renglones = usados.map((r): Renglon => ({ ubicacion: r.ubicacion.trim(), resta: r.resta, piezas: r.piezas.trim() ? num(r.piezas) : 1, ...(Object.fromEntries(MEDIDAS.map(k => [k, r[k].trim() ? num(r[k]) : null])) as Record<Medida, number | null>) }));
  const total = totalGenerador(renglones);
  const error = mal ? "Uno de los números no es válido. Está marcado en rojo." : usados.some(r => !r.piezas.trim() && MEDIDAS.every(k => !r[k].trim())) ? "Hay un renglón sin medidas. Escríbelas o quítalo." : usados.length && total <= 0 ? "Las medidas dan cero o menos. Revisa lo que se resta." : null;
  return { renglones, total, error };
}

// Cuadro para capturar las medidas de un concepto. Lo que se escribe pasa de inmediato a la estimación.
export function Medidas({ c, filas, edita, cambia, cierra }: { c: Concepto; filas: RenglonTxt[]; edita: boolean; cambia: (f: RenglonTxt[]) => void; cierra: () => void }) {
  const m = leerMedidas(filas), pide = medidasDe(c.unidad), conFactor = (pide === null && !/^(pza|pieza|pz)s?\.?$/i.test(c.unidad.trim())) || filas.some(f => f.factor);
  const cols = MEDIDAS.filter(k => k !== "factor" || conFactor), ver = filas.length ? filas : [vacio];
  const pon = (i: number, x: Partial<RenglonTxt>) => cambia(ver.map((f, j) => j === i ? { ...f, ...x } : f));
  const rara = pide === null ? -1 : m.renglones.findIndex(r => r.factor === null && MEDIDAS.filter(k => r[k] !== null).length !== pide);
  return <div className="p-5 space-y-3">
    <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-lg">Medidas de {c.clave}</h2><p className="text-sm text-slate-600 line-clamp-2" title={c.descripcion}>{c.descripcion}</p></div>
      <button type="button" className="icon-btn" title="Cerrar" aria-label="Cerrar" onClick={cierra}><IconX /></button></div>
    {edita && <p className="text-sm">Cada renglón multiplica las medidas que escribas por las piezas. Deja vacías las que no uses. Para quitar un hueco, como una puerta, elige <b>Resta</b>.</p>}
    <div className="overflow-auto max-h-[50vh]"><table className="w-full min-w-[44rem] text-sm"><thead className="sticky top-0 bg-white"><tr><th className="th">Ubicación</th>{cols.map(k => <th key={k} className="th text-right w-24 capitalize" title={k === "factor" ? "Lo que convierte a la unidad del concepto. Ej. kg por metro de varilla" : undefined}>{k}</th>)}<th className="th text-right w-20">Piezas</th><th className="th w-24">Suma o resta</th><th className="th text-right w-24">Total</th>{edita && <th className="th w-8" />}</tr></thead>
      <tbody>{ver.map((f, i) => { const t = leerMedidas([f]).renglones[0]; return <tr key={i}>
        <td className="td">{edita ? <input className="inp" value={f.ubicacion} maxLength={200} placeholder="Ej. Eje A, entre 1 y 2" aria-label={`Ubicación del renglón ${i + 1}`} onChange={e => pon(i, { ubicacion: e.target.value })} /> : f.ubicacion}</td>
        {[...cols, "piezas" as const].map(k => <td key={k} className="td text-right">{edita ? <input type="number" min={0} step="any" inputMode="decimal" placeholder={k === "piezas" ? "1" : ""} className={`inp text-right ${malNumero(f[k]) ? "border-red-700" : ""}`} value={f[k]} aria-invalid={malNumero(f[k])} aria-label={`${k} del renglón ${i + 1}`} onChange={e => pon(i, { [k]: e.target.value })} /> : f[k]}</td>)}
        <td className="td">{edita ? <select className="inp" value={f.resta ? "r" : "s"} aria-label={`Suma o resta del renglón ${i + 1}`} onChange={e => pon(i, { resta: e.target.value === "r" })}><option value="s">Suma</option><option value="r">Resta</option></select> : f.resta ? "Resta" : "Suma"}</td>
        <td className="td text-right whitespace-nowrap">{t ? n4(totalRenglon(t)) : ""}</td>
        {edita && <td className="td"><button type="button" className="icon-btn" title="Quitar renglón" aria-label={`Quitar el renglón ${i + 1}`} onClick={() => cambia(filas.filter((_, j) => j !== i))}><IconX /></button></td>}</tr>; })}</tbody></table></div>
    {m.error ? <p role="alert" className="text-sm text-red-800">{m.error}</p> : rara >= 0 && <p className="border-l-4 border-amber-500 bg-amber-50 p-2 text-sm">El concepto se cobra por {c.unidad}, que lleva {pide === 1 ? "una medida" : `${pide} medidas`}. Revisa el renglón de {m.renglones[rara].ubicacion ? `«${m.renglones[rara].ubicacion}»` : `${n4(totalRenglon(m.renglones[rara]))} ${c.unidad}`}.</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">{edita ? <button type="button" className="btn2" disabled={ver.length >= MAX_RENGLONES} onClick={() => cambia([...ver, vacio])}><IconPlus />Agregar renglón</button> : <span />}
      <div className="flex items-center gap-4"><span>Total: <b>{n4(m.total)} {c.unidad}</b></span><button type="button" className="btn" onClick={cierra}>Listo</button></div></div>
  </div>;
}
