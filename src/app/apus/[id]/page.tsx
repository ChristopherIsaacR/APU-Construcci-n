import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { actualizarPct, agregarLinea } from "../../actions";
import { DelBtn } from "@/components/DelBtn";
import { mxn, TIPOS } from "@/lib/fmt";
export default async function ApuDetalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const { data: a } = await sb.from("apus").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: lines }, { data: ins }, cd, pu] = await Promise.all([
    sb.from("apu_lines").select("id,cantidad,insumos(clave,descripcion,unidad,precio,tipo)").eq("apu_id", id),
    sb.from("insumos").select("id,clave,descripcion,unidad").order("clave").limit(1000),
    sb.rpc("apu_costo_directo", { p_apu: id }), sb.rpc("apu_precio_unitario", { p_apu: id })]);
  const P = [["indirecto_pct", "Indirectos %"], ["financiamiento_pct", "Financiamiento %"], ["utilidad_pct", "Utilidad %"], ["cargos_pct", "Cargos adicionales %"]] as const;
  return (<div className="space-y-5">
    <h1 className="text-2xl font-bold">{a.clave} · {a.descripcion} <span className="font-normal">({a.unidad})</span></h1>
    {canWrite && <form action={agregarLinea} className="grid sm:grid-cols-4 gap-2 bg-white p-3 border border-line"><input type="hidden" name="apu_id" value={id} />
      <select name="insumo_id" className="inp sm:col-span-2" required>{ins?.map(i => <option key={i.id} value={i.id}>{i.clave} — {i.descripcion} ({i.unidad})</option>)}</select>
      <input name="cantidad" type="number" step="0.000001" min="0" className="inp" placeholder="Cantidad / rendimiento" required /><button className="btn">Agregar insumo</button></form>}
    {!lines?.length ? <p>Esta matriz no tiene insumos. Agrégalos arriba para calcular el costo directo.</p> :
    <table className="w-full"><thead><tr><th className="th">Insumo</th><th className="th">Tipo</th><th className="th text-right">Cantidad</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th><th /></tr></thead>
      <tbody>{lines.map((l: any) => <tr key={l.id}><td className="td">{l.insumos.clave} {l.insumos.descripcion}</td><td className="td">{TIPOS[l.insumos.tipo]}</td>
        <td className="td text-right">{l.cantidad} {l.insumos.unidad}</td><td className="td text-right">{mxn(l.insumos.precio)}</td><td className="td text-right">{mxn(l.cantidad * l.insumos.precio)}</td>
        <td className="td">{canWrite && <DelBtn tabla="apu_lines" id={l.id} volver={`/apus/${id}`} />}</td></tr>)}</tbody></table>}
    <form action={actualizarPct} className="grid sm:grid-cols-5 gap-2 items-end"><input type="hidden" name="id" value={id} />
      {P.map(([k, t]) => <label key={k} className="text-sm">{t}<input name={k} type="number" step="0.001" min="0" max="100" defaultValue={a[k]} className="inp" disabled={!canWrite} /></label>)}
      {canWrite && <button className="btn2">Guardar porcentajes</button>}</form>
    <dl className="bg-white border-l-4 border-hard p-4 grid grid-cols-2 max-w-sm gap-y-1"><dt>Costo directo</dt><dd className="text-right">{mxn(cd.data)}</dd>
      <dt className="font-bold">Precio unitario</dt><dd className="text-right font-bold text-xl">{mxn(pu.data)}</dd></dl>
    {canWrite && <DelBtn tabla="apus" id={id} volver="/apus" />}</div>);
}
