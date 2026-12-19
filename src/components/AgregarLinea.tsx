"use client";
import { useState } from "react";
import { agregarLinea } from "@/app/actions";
import { mxn, TIPOS } from "@/lib/fmt";
import { IconPlus } from "./icons";
type Ins = { id: string; clave: string; descripcion: string; unidad: string; precio: number; tipo: string };
const etiqueta = (i: Ins) => `${i.clave} — ${i.descripcion} (${i.unidad})`;
// Formulario para agregar un insumo a la matriz: al elegirlo muestra tipo, precio y en qué unidad va la cantidad.
export function AgregarLinea({ apuId, apuUnidad, insumos }: { apuId: string; apuUnidad: string; insumos: Ins[] }) {
  const [texto, setTexto] = useState(""); const [cant, setCant] = useState("");
  const sel = insumos.find(i => etiqueta(i) === texto);
  const importe = sel && cant !== "" ? Number(cant) * Number(sel.precio) : null;
  return (<form action={agregarLinea} onSubmit={() => setTimeout(() => { setTexto(""); setCant(""); })} className="bg-white p-3 border border-line space-y-2">
    <input type="hidden" name="apu_id" value={apuId} />
    <div className="grid sm:grid-cols-4 gap-2 items-end">
      <label className="text-sm sm:col-span-2">Insumo
        <input name="insumo" list="lista-insumos" value={texto} onChange={e => setTexto(e.target.value)} className="inp" placeholder="Escribe clave o descripción, ej. tabique o MAT-017" autoComplete="off" required /></label>
      <datalist id="lista-insumos">{insumos.map(i => <option key={i.id} value={etiqueta(i)} />)}</datalist>
      <label className="text-sm">{sel ? `Cantidad de ${sel.unidad} por ${apuUnidad}` : `Cantidad por ${apuUnidad}`}
        <div className="flex items-center gap-1"><input name="cantidad" type="number" step="any" min="0" value={cant} onChange={e => setCant(e.target.value)} className="inp text-right" placeholder="0" required />
          <span className="text-sm text-slate-600 whitespace-nowrap">{sel ? `${sel.unidad}/${apuUnidad}` : ""}</span></div></label>
      <button className="btn inline-flex items-center justify-center gap-1.5" disabled={!sel}><IconPlus />Agregar</button></div>
    <p className="text-sm text-slate-600 min-h-5" aria-live="polite">{sel
      ? <><b className="text-ink">{TIPOS[sel.tipo]}</b> · {mxn(sel.precio)} por {sel.unidad}{importe !== null && <> · Importe: <b className="text-ink">{mxn(importe)}</b> por {apuUnidad}</>}</>
      : texto ? "Elige un insumo de la lista para continuar." : `Ejemplo: si 1 ${apuUnidad} lleva 12.5 piezas de block, escribe 12.5.`}</p>
  </form>);
}
