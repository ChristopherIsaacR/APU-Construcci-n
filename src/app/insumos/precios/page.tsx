import Link from "next/link";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import type { InsumoPrecio } from "@/lib/precios";
import { ActualizarPrecios, Deshacer } from "@/components/ActualizarPrecios";
import { IconAlert } from "@/components/icons";

type Ajuste = { id: string; created_at: string; motivo: string; n: number; deshecho_at: string | null };
const cuando = (f: string) => new Date(f).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });

export default async function Precios() {
  const { sb, canWrite } = await ctx();
  if (!canWrite) return <p>Tu rol no permite cambiar precios. Pide permiso de edición a un administrador de tu empresa.</p>;
  const [filas, { data, error }] = await Promise.all([
    todas<InsumoPrecio>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,tipo,precio").order("clave").order("id").range(a, b)),
    sb.from("ajustes_precios").select("id,created_at,motivo,n,deshecho_at").order("created_at", { ascending: false }).limit(10)]);
  if (error) console.error("[Precios] historial:", error.message);
  const insumos = filas.map(i => ({ ...i, precio: Number(i.precio) })), historial = (data ?? []) as Ajuste[];
  const ultimo = historial.find(h => !h.deshecho_at)?.id;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Actualizar precios de golpe</h1>
        <p className="text-sm text-slate-600">Cambia muchos precios a la vez. Primero ves cómo quedarían; nada se guarda hasta que lo confirmes.</p></div>
      <Link href="/insumos" className="btn2">Volver a insumos</Link></div>

    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm"><b className="text-red-800">Falta un paso en la base de datos.</b>
      <p>Corre la migración <b>0006_precios.sql</b> en el editor SQL de Supabase y recarga esta página. Si ya la corriste, avisa al desarrollador.</p></div>
    : !insumos.length ? <p>Aún no hay insumos en el catálogo. Agrégalos primero para poder actualizar sus precios.</p>
    : <>
      <div role="note" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm flex items-start gap-2">
        <span className="text-amber-700 shrink-0 mt-0.5"><IconAlert /></span>
        <p><b className="text-amber-900">También cambian los presupuestos que ya entregaste.</b> Las matrices y todos los presupuestos se recalculan con los precios nuevos. Antes de aplicar, descarga el PDF de los que ya entregaste para conservar sus precios.</p></div>
      <ActualizarPrecios insumos={insumos} />
    </>}

    {historial.length > 0 && <section className="space-y-2"><h2 className="text-lg font-bold">Últimas actualizaciones</h2>
      <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full"><thead><tr><th className="th">Fecha</th><th className="th">Qué se hizo</th><th className="th text-right">Precios</th><th className="th" /></tr></thead>
        <tbody>{historial.map(h => <tr key={h.id} className={h.deshecho_at ? "text-slate-500" : ""}>
          <td className="td whitespace-nowrap">{cuando(h.created_at)}</td><td className="td">{h.motivo}</td><td className="td text-right">{h.n}</td>
          <td className="td text-right">{h.deshecho_at ? "Deshecha" : h.id === ultimo && <Deshacer id={h.id} motivo={h.motivo} />}</td></tr>)}</tbody></table></div>
      <p className="text-sm text-slate-600">Se deshacen de la más reciente a la más antigua.</p></section>}
  </div>;
}
