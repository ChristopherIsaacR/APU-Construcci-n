import { ctx } from "@/lib/org";
import { crearInsumo } from "../actions";
import { DelBtn } from "@/components/DelBtn";
import { mxn, TIPOS } from "@/lib/fmt";
export default async function Insumos() {
  const { sb, canWrite } = await ctx();
  const { data } = await sb.from("insumos").select("*").order("tipo").order("clave").limit(1000);
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Catálogo de insumos</h1>
    {canWrite && <form action={crearInsumo} className="grid sm:grid-cols-6 gap-2 bg-white p-3 border border-line">
      <select name="tipo" className="inp">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input name="clave" className="inp" placeholder="Clave" required /><input name="descripcion" className="inp sm:col-span-2" placeholder="Descripción" required />
      <input name="unidad" className="inp" placeholder="Unidad (m3, kg, jor)" required />
      <input name="precio" type="number" step="0.0001" min="0" className="inp" placeholder="Precio" required />
      <button className="btn sm:col-span-6">Agregar insumo</button></form>}
    {!data?.length ? <p>Aún no hay insumos. Agrega el primero con el formulario.</p> :
    <table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Descripción</th><th className="th">Tipo</th><th className="th">Unidad</th><th className="th text-right">Precio</th><th /></tr></thead>
      <tbody>{data.map(i => <tr key={i.id}><td className="td">{i.clave}</td><td className="td">{i.descripcion}</td><td className="td">{TIPOS[i.tipo]}</td><td className="td">{i.unidad}</td>
        <td className="td text-right">{mxn(i.precio)}</td><td className="td">{canWrite && <DelBtn tabla="insumos" id={i.id} volver="/insumos" />}</td></tr>)}</tbody></table>}</div>);
}
