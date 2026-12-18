import { borrar } from "@/app/actions";
export function DelBtn({ tabla, id, volver }: { tabla: string; id: string; volver: string }) {
  return (<form action={borrar}><input type="hidden" name="tabla" value={tabla} /><input type="hidden" name="id" value={id} /><input type="hidden" name="volver" value={volver} />
    <button className="text-red-700 underline text-sm" aria-label="Eliminar">Eliminar</button></form>);
}
