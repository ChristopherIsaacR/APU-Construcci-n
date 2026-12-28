"use client";
import { Espera } from "./Espera";
import { useRef, useState } from "react";
import { entregarPresupuesto, reabrirPresupuesto } from "@/app/actions";
import { IconAlert, IconCheck } from "./icons";

// Botón con confirmación para marcar un presupuesto como entregado, o para reabrirlo
export function Entregar({ id, reabrir, total, enCero = [] }: { id: string; reabrir?: boolean; total: string; enCero?: string[] }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<{ error: string; ayuda?: string } | null>(null);
  async function si() {
    setOcupado(true); setError(null);
    try {
      const r = await (reabrir ? reabrirPresupuesto(id) : entregarPresupuesto(id));
      if (r.ok) dlg.current?.close(); else setError(r);
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página para ver si el cambio se guardó." }); }
    finally { setOcupado(false); }
  }
  return <><button type="button" className={reabrir ? "btn2" : "btn inline-flex items-center gap-1.5"} onClick={() => { setError(null); dlg.current?.showModal(); }}>{!reabrir && <IconCheck />}{reabrir ? "Reabrir para cambiarlo" : "Marcar como entregado"}</button>
    <dialog ref={dlg} className="dlg" aria-label={reabrir ? "Reabrir presupuesto" : "Marcar como entregado"}><div className="p-5 space-y-4 max-w-md">
      <h2 className="font-bold text-lg">{reabrir ? "¿Reabrir este presupuesto?" : "¿Marcar como entregado?"}</h2>
      {reabrir ? <p className="text-sm">Volverá a calcularse con los <b>precios de hoy</b>, así que el total de {total} puede cambiar. Descarga antes su PDF si necesitas conservarlo.</p>
        : <p className="text-sm">Se guarda como está ahora, con un total de <b>{total}</b>. Aunque después cambien los precios o las matrices, este presupuesto y su PDF se quedan igual. No se podrá editar hasta que lo reabras.</p>}
      {enCero.length > 0 && <p role="note" className="text-sm border-l-4 border-amber-500 bg-amber-50 p-2 flex gap-2"><span className="text-amber-700 shrink-0"><IconAlert /></span>
        <span><b>Revisa antes de entregar:</b> {enCero.length === 1 ? "este trabajo está" : "estos trabajos están"} en $0.00: {enCero.slice(0, 8).join(", ")}{enCero.length > 8 && ` y ${enCero.length - 8} más`}.</span></p>}
      {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button>
        <button type="button" className="btn" disabled={ocupado} onClick={si}>{ocupado ? <Espera>Guardando…</Espera> : reabrir ? "Sí, reabrir" : "Sí, está entregado"}</button></div></div></dialog></>;
}
