"use client";
import { Espera } from "./Espera";
import { useRef, useState } from "react";
import { borrarVacias } from "@/app/actions";
import { IconAlert, IconTrash } from "./icons";

// Limpieza: matrices sin renglones que nadie usa, por ejemplo las de un catálogo importado por error
export function BorrarVacias({ vacias }: { vacias: { id: string; clave: string }[] }) {
  const dlg = useRef<HTMLDialogElement>(null), n = vacias.length;
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<{ error: string; ayuda?: string } | null>(null);
  async function si() {
    setOcupado(true); setError(null);
    try { const r = await borrarVacias(vacias.map(v => v.id)); if (r.ok) dlg.current?.close(); else setError(r); }
    catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página." }); }
    finally { setOcupado(false); }
  }
  return <div className="text-sm text-slate-600 flex flex-wrap items-center gap-2"><span>{n === 1 ? "Hay 1 matriz vacía que nadie usa." : `Hay ${n} matrices vacías que nadie usa.`}</span>
    <button type="button" className="underline text-red-700" onClick={() => { setError(null); dlg.current?.showModal(); }}>{n === 1 ? "Eliminarla" : "Eliminarlas"}</button>
    <dialog ref={dlg} className="dlg text-ink" aria-label="Eliminar matrices vacías"><div className="p-5 space-y-4 max-w-md">
      <div className="flex gap-3"><span className="shrink-0 rounded-full bg-red-100 text-red-700 p-2 h-fit"><IconAlert /></span><div className="space-y-2"><h2 className="font-bold text-lg">¿Eliminar {n === 1 ? "esta matriz vacía" : `estas ${n} matrices vacías`}?</h2>
        <p>No tienen insumos y no están en ningún presupuesto. Esta acción no se puede deshacer.</p><p className="max-h-40 overflow-y-auto break-words font-medium">{vacias.map(v => v.clave).join(", ")}</p></div></div>
      {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button>
        <button type="button" className="btn-danger" disabled={ocupado} onClick={si}><IconTrash />{ocupado ? <Espera>Eliminando…</Espera> : "Eliminar"}</button></div></div></dialog></div>;
}
