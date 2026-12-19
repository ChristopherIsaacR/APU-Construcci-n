"use client";
import { borrar, borrarApu, borrarInsumo } from "@/app/actions";
// Pide confirmación antes de borrar. Insumos y matrices avisan si están en uso.
export function DelBtn({ tabla, id, volver }: { tabla: string; id: string; volver: string }) {
  return (<form action={tabla === "insumos" ? borrarInsumo : tabla === "apus" ? borrarApu : borrar} onSubmit={e => { if (!confirm("¿Eliminar este registro? No se puede deshacer.")) e.preventDefault(); }}>
    <input type="hidden" name="tabla" value={tabla} /><input type="hidden" name="id" value={id} /><input type="hidden" name="volver" value={volver} />
    <button className="text-red-700 underline text-sm" aria-label="Eliminar">Eliminar</button></form>);
}
