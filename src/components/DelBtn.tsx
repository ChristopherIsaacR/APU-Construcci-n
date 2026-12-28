"use client";
import { Enviar } from "@/components/Navegacion";
import { useRef } from "react";
import { borrar, borrarApu, borrarInsumo } from "@/app/actions";
import { IconAlert, IconTrash } from "./icons";
// Botón de borrar con ventana de confirmación propia de la app (no la del navegador).
// Insumos y matrices avisan si están en uso. Con `texto` se muestra ícono + texto; sin él, solo ícono.
export function DelBtn({ tabla, id, volver, texto, que = "este registro" }: { tabla: string; id: string; volver: string; texto?: string; que?: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  return (<>
    <button type="button" onClick={() => dlg.current?.showModal()} title={texto ?? "Eliminar"} aria-label={texto ?? "Eliminar"}
      className={texto ? "btn-danger" : "icon-btn text-red-700 hover:bg-red-700 hover:text-white"}><IconTrash />{texto}</button>
    <dialog ref={dlg} className="dlg" onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}>
      <form action={tabla === "insumos" ? borrarInsumo : tabla === "apus" ? borrarApu : borrar} className="p-5 space-y-4 max-w-sm">
        <input type="hidden" name="tabla" value={tabla} /><input type="hidden" name="id" value={id} /><input type="hidden" name="volver" value={volver} />
        <div className="flex gap-3"><span className="shrink-0 rounded-full bg-red-100 text-red-700 p-2 h-fit"><IconAlert /></span>
          <div><h2 className="font-bold text-lg">¿Eliminar {que}?</h2><p className="text-sm text-slate-600 mt-1">Esta acción no se puede deshacer.</p></div></div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button>
          <Enviar className="btn-danger"><IconTrash />Eliminar</Enviar></div>
      </form>
    </dialog></>);
}
