import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { actualizarConcepto, agregarConcepto } from "../../actions";
import { DelBtn } from "@/components/DelBtn";
import { IconCheck, IconPlus } from "@/components/icons";

export default async function ProyectoDetalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const { data: proyecto } = await sb.from("projects").select("id,nombre,created_at").eq("id", id).maybeSingle();
  if (!proyecto) notFound();

  const [{ data: items }, { data: apus }] = await Promise.all([
    sb.from("budget_items").select("id,apu_id,cantidad,apus(clave,descripcion,unidad)").eq("project_id", id),
    sb.from("apus").select("id,clave,descripcion,unidad").order("clave").limit(1000),
  ]);
  const precios = await Promise.all((items ?? []).map(item => sb.rpc("apu_precio_unitario", { p_apu: item.apu_id })));
  const total = (items ?? []).reduce((sum, item, index) => sum + Number(item.cantidad) * Number(precios[index].data ?? 0), 0);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className="text-2xl font-bold">{proyecto.nombre}</h1>
      <Link className="underline" href="/proyectos">Volver a presupuestos</Link>
    </div>
    {canWrite && <form action={agregarConcepto} className="grid sm:grid-cols-4 gap-2 bg-white p-3 border border-line">
      <input type="hidden" name="project_id" value={id} />
      <select name="apu_id" className="inp sm:col-span-2" required defaultValue="">
        <option value="" disabled>Selecciona una matriz de APU</option>
        {apus?.map(a => <option key={a.id} value={a.id}>{a.clave} — {a.descripcion} ({a.unidad})</option>)}
      </select>
      <input name="cantidad" type="number" step="0.0001" min="0" className="inp" placeholder="Cantidad" required />
      <button className="btn inline-flex items-center justify-center gap-1.5" disabled={!apus?.length}><IconPlus />Agregar concepto</button>
    </form>}
    {!items?.length ? <p>Este presupuesto aún no tiene conceptos. Agrega una matriz de APU para comenzar.</p> :
      <div className="overflow-x-auto"><table className="w-full"><thead><tr>
        <th className="th">Clave</th><th className="th">Concepto</th><th className="th">Unidad</th>
        <th className="th text-right">Cantidad</th><th className="th text-right">Precio unitario</th><th className="th text-right">Importe</th><th />
      </tr></thead><tbody>{items.map((item, index) => {
        const apu = item.apus as unknown as { clave: string; descripcion: string; unidad: string } | null;
        const pu = Number(precios[index].data ?? 0);
        return <tr key={item.id}>
          <td className="td"><Link className="underline" href={`/apus/${item.apu_id}`}>{apu?.clave ?? "APU"}</Link></td>
          <td className="td">{apu?.descripcion ?? "Matriz no disponible"}</td><td className="td">{apu?.unidad ?? "—"}</td>
          <td className="td text-right">{canWrite ?
            <form action={actualizarConcepto} className="flex items-center justify-end gap-1"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="project_id" value={id} />
              <input name="cantidad" type="number" step="0.0001" min="0" defaultValue={item.cantidad} className="inp w-28 text-right" required aria-label={`Cantidad de ${apu?.clave ?? "concepto"}`} />
              <button className="icon-btn" title="Guardar cantidad" aria-label={`Guardar cantidad de ${apu?.clave ?? "concepto"}`}><IconCheck /></button></form>
            : item.cantidad}</td><td className="td text-right">{mxn(pu)}</td>
          <td className="td text-right">{mxn(Number(item.cantidad) * pu)}</td>
          <td className="td">{canWrite && <DelBtn tabla="budget_items" id={item.id} volver={`/proyectos/${id}`} que={`el concepto ${apu?.clave ?? ""} del presupuesto`} />}</td>
        </tr>;
      })}</tbody><tfoot><tr><td className="pt-3 font-bold" colSpan={5}>Total del presupuesto</td><td className="pt-3 text-right font-bold">{mxn(total)}</td><td /></tr></tfoot></table></div>}
    {canWrite && <div className="pt-2"><DelBtn tabla="projects" id={id} volver="/proyectos" texto="Eliminar presupuesto" que="este presupuesto" /></div>}
  </div>;
}
