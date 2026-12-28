"use client";
import { useState } from "react";
import { agregarTrabajo } from "@/app/actions";
import { Ventana } from "./Ventana";

const UNIDADES = [["m2", "m2: superficie (muro, piso, pintura)"], ["m", "m: largo (tubo, guarnición, castillo)"], ["m3", "m3: volumen (concreto, excavación)"], ["pza", "pza: piezas (puerta, lámpara)"], ["kg", "kg: peso (acero)"], ["lote", "lote: todo junto, un solo precio"]];
type Apu = { id: string; clave: string; descripcion: string; unidad: string };
const etiqueta = (a: Apu) => `${a.clave} — ${a.descripcion.slice(0, 110)} (${a.unidad})`;
// Agrega un trabajo a la obra sin salir de ella: uno nuevo (la app le pone la clave) o uno que ya tiene su precio armado
export function AgregarTrabajo({ obra, apus, partidas }: { obra: string; apus: Apu[]; partidas: { id: string; nombre: string }[] }) {
  const [ya, setYa] = useState(false), [unidad, setUnidad] = useState("m2"), [texto, setTexto] = useState("");
  const sel = apus.find(a => etiqueta(a) === texto), mide = ya ? sel?.unidad : unidad === "otra" ? "" : unidad;
  async function guardar(f: FormData) {
    if (ya && !sel) return { error: "Elige un trabajo de la lista que aparece al escribir." };
    if (ya) f.set("apu_id", sel!.id);
    const r = await agregarTrabajo(f); if (!r.error) { setTexto(""); setUnidad("m2"); } // el formulario se limpia: que coincida con lo que se ve
    return r;
  }
  const modo = (v: boolean, t: string) => <button type="button" aria-pressed={ya === v} onClick={() => setYa(v)} className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-hard ${ya === v ? "bg-navy border-navy text-white" : "border-line hover:border-hard hover:text-hard-oscuro"}`}>{t}</button>;
  return <Ventana titulo="Agregar trabajo" guardar={ya ? "Agregar" : "Agregar y seguir"} otro accion={guardar}>
    <input type="hidden" name="project_id" value={obra} />
    {apus.length > 0 && <div role="group" aria-label="Tipo de trabajo" className="flex gap-2">{modo(false, "Es nuevo")}{modo(true, "Ya tengo su precio")}</div>}
    {ya ? <label className="block text-sm font-medium">¿Cuál?<input list="trabajos" value={texto} onChange={e => setTexto(e.target.value)} className="inp mt-1 font-normal" placeholder="Escribe para buscar, ej. muro" autoComplete="off" required /><datalist id="trabajos">{apus.map(a => <option key={a.id} value={etiqueta(a)} />)}</datalist></label>
      : <><label className="block text-sm font-medium">¿Qué se va a hacer?<textarea name="descripcion" rows={2} className="inp mt-1 font-normal" required maxLength={3000} autoFocus placeholder="Ej. Muro de block de 15 cm" /></label>
        <label className="block text-sm font-medium">¿Cómo se mide?<select name="unidad" value={unidad} onChange={e => setUnidad(e.target.value)} className="inp mt-1 font-normal">{UNIDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}<option value="otra">Otra…</option></select></label>
        {unidad === "otra" && <label className="block text-sm font-medium">Escribe la unidad<input name="otra" className="inp mt-1 font-normal" required maxLength={20} placeholder="Ej. viaje" /></label>}</>}
    <label className="block text-sm font-medium">¿Cuánto se va a hacer?<span className="flex items-center gap-2 mt-1"><input name="cantidad" type="number" step="0.0001" min="0" className="inp font-normal !w-40" required placeholder="Ej. 40" /><span className="font-normal text-slate-600">{mide}</span></span></label>
    {partidas.length > 0 && <label className="block text-sm font-medium">¿En qué grupo va?<select name="partida_id" className="inp mt-1 font-normal" defaultValue={partidas[partidas.length - 1].id}>{partidas.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {x.nombre}</option>)}<option value="">En ninguno</option></select></label>}
  </Ventana>;
}
