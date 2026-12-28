"use client";
import Link, { Enviar } from "@/components/Navegacion";
import { useState } from "react";
import { agregarLinea } from "@/app/actions";
import { mxn, TIPOS, TIPOS_APU } from "@/lib/fmt";
import { IconPlus } from "./icons";
// precio = precio real (mano de obra ya con FSR; básicos y cuadrillas = su costo directo)
type Op = { id: string; clave: string; descripcion: string; unidad: string; precio: number; tipo: string; esMatriz: boolean };
// El servidor reconoce básicos y cuadrillas por el sufijo " · Básico" / " · Cuadrilla"
const etiqueta = (o: Op) => `${o.clave} — ${o.descripcion} (${o.unidad})${o.esMatriz ? ` · ${TIPOS_APU[o.tipo]}` : ""}`;
const llano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const esMO = (o?: Op) => !!o && (o.esMatriz ? o.tipo === "cuadrilla" : o.tipo === "mano_obra");
// El rendimiento solo tiene sentido si la unidad es distinta (en una cuadrilla, jor por jor, se captura cantidad)

// Agrega un insumo, básico o cuadrilla a la matriz. Muestra tipo, precio y en qué unidad va la cantidad.
// Para mano de obra y cuadrillas se puede capturar el rendimiento (m2 por jornada) y se convierte a cantidad.
export function AgregarLinea({ apuId, apuUnidad, opciones, cuadrilla = false }: { apuId: string; apuUnidad: string; opciones: Op[]; cuadrilla?: boolean }) {
  const [texto, setTexto] = useState(""), [valor, setValor] = useState(""), [porRend, setPorRend] = useState(true);
  const sel = opciones.find(o => etiqueta(o) === texto);
  const hay = opciones.some(o => llano(etiqueta(o)).includes(llano(texto)));
  const puedeRend = esMO(sel) && sel!.unidad !== apuUnidad;
  const rend = puedeRend && porRend;
  const v = Number(valor);
  const cantidad = valor === "" ? "" : rend ? (v > 0 ? String(1 / v) : "") : valor;
  const importe = sel && cantidad !== "" ? Number(cantidad) * sel.precio : null;
  const tipoTxt = sel ? (sel.esMatriz ? TIPOS_APU[sel.tipo] : TIPOS[sel.tipo]) : "";
  return (<form action={agregarLinea} onSubmit={() => setTimeout(() => { setTexto(""); setValor(""); })} className="bg-white p-3 border border-line rounded-md space-y-2">
    <input type="hidden" name="apu_id" value={apuId} /><input type="hidden" name="cantidad" value={cantidad} />
    <div className="grid sm:grid-cols-4 gap-2 items-end">
      <label className="text-sm sm:col-span-2">{cuadrilla ? "Trabajador (mano de obra)" : "¿Qué lleva? Un material, un trabajador, una máquina…"}
        <input name="insumo" list="lista-insumos" value={texto} onChange={e => setTexto(e.target.value)} className="inp" placeholder={cuadrilla ? "Escribe clave o puesto, ej. peón o MO-001" : "Escribe para buscar, ej. cemento"} autoComplete="off" required /></label>
      <datalist id="lista-insumos">{opciones.map(o => <option key={o.id} value={etiqueta(o)} />)}</datalist>
      <label className="text-sm">{!sel ? (cuadrilla ? `Cantidad por ${apuUnidad}` : `¿Cuánto para 1 ${apuUnidad}?`) : rend ? `Rendimiento: ${apuUnidad} por ${sel.unidad}` : `Cantidad de ${sel.unidad} por ${apuUnidad}`}
        <div className="flex items-center gap-1"><input type="number" step="any" min="0" value={valor} onChange={e => setValor(e.target.value)} className="inp text-right" placeholder="0" required aria-label="Cantidad" />
          <span className="text-sm text-slate-600 whitespace-nowrap">{sel ? (rend ? `${apuUnidad}/${sel.unidad}` : `${sel.unidad}/${apuUnidad}`) : ""}</span></div></label>
      <Enviar className="btn inline-flex items-center justify-center gap-1.5" disabled={!sel || cantidad === ""}><IconPlus />Agregar</Enviar></div>
    {puedeRend && <div className="flex gap-4 text-sm" role="radiogroup" aria-label="Forma de captura">
      <label className="inline-flex items-center gap-1"><input type="radio" checked={porRend} onChange={() => { setPorRend(true); setValor(""); }} />Por rendimiento ({apuUnidad} por {sel!.unidad})</label>
      <label className="inline-flex items-center gap-1"><input type="radio" checked={!porRend} onChange={() => { setPorRend(false); setValor(""); }} />Por cantidad ({sel!.unidad} por {apuUnidad})</label></div>}
    <p className="text-sm text-slate-600 min-h-5" aria-live="polite">{sel
      ? <><b className="text-ink">{tipoTxt}</b> · {mxn(sel.precio)} por {sel.unidad}{sel.esMatriz && " (costo directo)"}
          {rend && cantidad !== "" && <> · Equivale a {Number(Number(cantidad).toFixed(6))} {sel.unidad}/{apuUnidad}</>}
          {importe !== null && <> · Importe: <b className="text-ink">{mxn(importe)}</b> por {apuUnidad}</>}</>
      : texto && !hay ? <>«{texto.slice(0, 60)}» no está en tus precios. Agrégalo primero en <Link href="/insumos" className="underline text-navy">Insumos</Link> y regresa.</>
      : texto ? "Elige una opción de la lista para continuar." : cuadrilla ? "Ejemplo: para 1 oficial + 1 peón + 0.1 cabo, agrega cada uno con cantidad 1, 1 y 0.1." : `Ejemplo: si 1 ${apuUnidad} lleva 12.5 piezas de block, escribe 12.5. Para mano de obra puedes capturar cuánto avanza por jornada.`}</p>
  </form>);
}
