"use client";
import { Espera } from "./Espera";
import { useRef, useState } from "react";
import { eliminarEstimacion, pagarEstimacion } from "@/app/proyectos/[id]/estimaciones/actions";
import { IconCheck, IconTrash } from "./icons";

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }); // AAAA-MM-DD
export function AccionesEstimacion({ projectId, id, numero, pagada, ultima }: { projectId: string; id: string; numero: number; pagada: boolean; ultima: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [que, setQue] = useState<"pagar" | "quitar" | "eliminar">("pagar"), [fecha, setFecha] = useState("");
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<{ error: string; ayuda?: string } | null>(null);
  const abre = (q: typeof que) => { setQue(q); setFecha(hoy()); setError(null); dlg.current?.showModal(); };
  async function si() {
    setOcupado(true); setError(null);
    try {
      const x = await (que === "eliminar" ? eliminarEstimacion(projectId, id) : pagarEstimacion(projectId, id, que === "pagar" ? fecha : null));
      if (x.ok) dlg.current?.close(); else setError(x);
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página para ver si se hizo el cambio." }); } finally { setOcupado(false); }
  }
  return <>{pagada ? <button type="button" className="btn2" onClick={() => abre("quitar")}>Quitar pago</button> : <button type="button" className="btn2" onClick={() => abre("pagar")}><IconCheck />Ya la pagaron</button>}
    {ultima && !pagada && <button type="button" className="icon-btn" title="Eliminar" aria-label={`Eliminar la estimación ${numero}`} onClick={() => abre("eliminar")}><IconTrash /></button>}
    <dialog ref={dlg} className="dlg text-left" aria-label={`Estimación ${numero}`}><div className="p-5 space-y-4 max-w-md">
      <h2 className="font-bold text-lg">{que === "pagar" ? `¿Cuándo te pagaron la estimación ${numero}?` : que === "quitar" ? `¿Quitar el pago de la estimación ${numero}?` : `¿Eliminar la estimación ${numero}?`}</h2>
      {que === "pagar" ? <label className="text-sm block">Fecha de pago<input type="date" className="inp mt-1" value={fecha} onChange={e => setFecha(e.target.value)} /><span className="block mt-1 text-slate-600">Al marcarla como pagada ya no se puede cambiar.</span></label>
        : <p className="text-sm">{que === "quitar" ? "Vuelve a quedar por cobrar." : "Se borran las cantidades que capturaste. No se puede recuperar."}</p>}
      {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button>
        <button type="button" className={que === "eliminar" ? "btn-danger" : "btn"} disabled={ocupado || (que === "pagar" && !fecha)} onClick={si}>{ocupado ? <Espera>Guardando…</Espera> : que === "eliminar" ? "Sí, eliminar" : que === "pagar" ? "Guardar" : "Sí, quitar"}</button></div></div></dialog></>;
}
