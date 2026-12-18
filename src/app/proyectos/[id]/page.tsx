import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { agregarConcepto } from "../../actions";
import { DelBtn } from "@/components/DelBtn";
import { mxn, TIPOS } from "@/lib/fmt";
export default async function Presupuesto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const { data: p } = await sb.from("projects").select("id,nombre").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: items }, { data: apus }] = await Promise.all([
    sb.from("presupuesto_importes").select("id,apu_id,cantidad,pu,importe").eq("project_id", id), // importes calculados en BD
    sb.from("apus").select("id,clave,descripcion,unidad").order("clave").limit(500)]);
  const A = new Map((apus ?? []).map(a => [a.id, a] as const));
  const total = (items ?? []).reduce((s, i) => s + Number(i.importe), 0);
  const ids = [...new Set((items ?? []).map(i => i.apu_id))];
  const { data: ls } = ids.length ? await sb.from("apu_lines").select("apu_id,cantidad,insumos(clave,descripcion,unidad,precio,tipo)").in("apu_id", ids) : { data: [] as any[] };
  const ex = new Map<string, any>();
  for (const it of items ?? []) for (const l of (ls ?? []).filter((x: any) => x.apu_id === it.apu_id)) {
    const k = l.insumos.clave, c = ex.get(k) ?? { ...l.insumos, cant: 0 }; c.cant += Number(l.cantidad) * Number(it.cantidad); ex.set(k, c); }
  return (<div className="space-y-6"><h1 className="text-2xl font-bold">{p.nombre}</h1>
    {canWrite && <form action={agregarConcepto} className="grid sm:grid-cols-4 gap-2 bg-white p-3 border border-line"><input type="hidden" name="project_id" value={id} />
      <select name="apu_id" className="inp sm:col-span-2" required>{apus?.map(a => <option key={a.id} value={a.id}>{a.clave} — {a.descripcion} ({a.unidad})</option>)}</select>
      <input name="cantidad" type="number" step="0.0001" min="0" className="inp" placeholder="Cantidad de obra" required /><button className="btn">Agregar concepto</button></form>}
    <section><h2 className="font-bold mb-2">Conceptos</h2>{!items?.length ? <p>Agrega conceptos desde tus matrices de APU.</p> :
      <table className="w-full"><thead><tr><th className="th">Concepto</th><th className="th text-right">Cantidad</th><th className="th text-right">P. unitario</th><th className="th text-right">Importe</th><th /></tr></thead>
        <tbody>{items.map(i => { const a = A.get(i.apu_id); return <tr key={i.id}><td className="td">{a?.clave} {a?.descripcion}</td><td className="td text-right">{i.cantidad} {a?.unidad}</td>
          <td className="td text-right">{mxn(i.pu)}</td><td className="td text-right">{mxn(i.importe)}</td><td className="td">{canWrite && <DelBtn tabla="budget_items" id={i.id} volver={`/proyectos/${id}`} />}</td></tr>; })}</tbody>
        <tfoot><tr><td colSpan={3} className="pt-2 font-bold text-right pr-3">Total (sin IVA)</td><td className="pt-2 text-right font-bold text-xl">{mxn(total)}</td></tr></tfoot></table>}</section>
    {ex.size > 0 && <section><h2 className="font-bold mb-2">Explosión de insumos</h2><table className="w-full"><thead><tr><th className="th">Insumo</th><th className="th">Tipo</th><th className="th text-right">Cantidad total</th><th className="th text-right">Importe</th></tr></thead>
      <tbody>{[...ex.values()].sort((a, b) => a.tipo.localeCompare(b.tipo)).map(e => <tr key={e.clave}><td className="td">{e.clave} {e.descripcion}</td><td className="td">{TIPOS[e.tipo]}</td>
        <td className="td text-right">{e.cant.toFixed(3)} {e.unidad}</td><td className="td text-right">{mxn(e.cant * e.precio)}</td></tr>)}</tbody></table></section>}
    {canWrite && <DelBtn tabla="projects" id={id} volver="/proyectos" />}</div>);
}
