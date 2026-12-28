"use client";
import { Espera } from "./Espera";
import Link from "@/components/Navegacion";
import { useRef, useState } from "react";
import { usarAnalisis } from "@/app/buscar/actions";
import { IconCheck, IconCopy } from "./icons";

// Botón para llevar un análisis a otra obra que siga en captura
export function UsarAnalisis({ apu, clave, unidad, obras }: { apu: string; clave: string; unidad: string; obras: { id: string; nombre: string }[] }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false), [obra, setObra] = useState(""), [cantidad, setCantidad] = useState(""), [copia, setCopia] = useState(true);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<{ error: string; ayuda?: string } | null>(null), [listo, setListo] = useState<{ apu: string; obra: string } | null>(null);
  const n = Number(cantidad);
  async function agregar() {
    setOcupado(true); setError(null);
    try { const x = await usarAnalisis({ apu, obra, cantidad: n, copia }); if (x.ok) setListo({ apu: x.apu, obra }); else setError(x); }
    catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Antes de reintentar, abre la obra para ver si ya se agregó." }); } finally { setOcupado(false); }
  }
  return <><button type="button" className="btn2 text-sm whitespace-nowrap" onClick={() => { setAbierto(true); setListo(null); setError(null); setCantidad(""); dlg.current?.showModal(); }}><IconCopy />Usar en otra obra</button>
    <dialog ref={dlg} className="dlg w-[min(92vw,28rem)] text-left" aria-label={`Usar ${clave} en otra obra`} onClose={() => setAbierto(false)}>{abierto && <div className="p-5 space-y-4">
      <h2 className="font-bold text-lg">Usar {clave} en otra obra</h2>
      {listo ? <><p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>Se agregó a {obras.find(o => o.id === listo.obra)?.nombre}.</p>
          <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()}>Seguir buscando</button><Link className="btn2" href={`/apus/${listo.apu}`}>Abrir el análisis</Link><Link className="btn" href={`/proyectos/${listo.obra}`}>Ir a la obra</Link></div></>
      : !obras.length ? <><p className="text-sm">No hay obras en captura. Las entregadas no admiten cambios: crea una obra nueva en el inicio y vuelve a buscar.</p><div className="flex justify-end"><button type="button" className="btn2" onClick={() => dlg.current?.close()}>Cerrar</button></div></>
      : <><label className="text-sm block">¿En qué obra?<select className="inp mt-1" value={obra} onChange={e => setObra(e.target.value)}><option value="">Elige una obra</option>{obras.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
        <label className="text-sm block">¿Cuánto, en {unidad}?<input type="number" min={0} step="any" inputMode="decimal" className="inp mt-1" value={cantidad} onChange={e => setCantidad(e.target.value)} /></label>
        <label className="text-sm flex items-start gap-2"><input type="checkbox" className="mt-1" checked={copia} onChange={e => setCopia(e.target.checked)} /><span><b>Hacer una copia aparte</b><br />{copia ? "Podrás cambiarla sin afectar a las otras obras." : "Las dos obras usarán la misma matriz: si la cambias en una, cambia en la otra."}</span></label>
        <p className="text-sm text-slate-600">Se agrega con los precios de insumos de hoy y sus mismos porcentajes de indirectos y utilidad.</p>
        {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
        <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()}>Cancelar</button><button type="button" className="btn" disabled={ocupado || !obra || !(n > 0)} onClick={agregar}>{ocupado ? <Espera>Agregando…</Espera> : "Agregar"}</button></div></>}
    </div>}</dialog></>;
}
