import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearApu } from "../actions";
import { mxn } from "@/lib/fmt";
export default async function Apus() {
  const { sb, canWrite } = await ctx();
  const { data } = await sb.from("apus").select("id,clave,descripcion,unidad").order("clave").limit(500);
  const pus = await Promise.all((data ?? []).map(a => sb.rpc("apu_precio_unitario", { p_apu: a.id })));
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Matrices de APU</h1>
    {canWrite && <form action={crearApu} className="grid sm:grid-cols-4 gap-2 bg-white p-3 border border-line">
      <input name="clave" className="inp" placeholder="Clave" required /><input name="descripcion" className="inp sm:col-span-2" placeholder="Concepto (ej. Muro de block 15 cm)" required />
      <input name="unidad" className="inp" placeholder="Unidad (m2)" required /><button className="btn sm:col-span-4">Crear matriz</button></form>}
    {!data?.length ? <p>Todavía no tienes matrices. Crea la primera arriba.</p> :
    <table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Concepto</th><th className="th">Unidad</th><th className="th text-right">Precio unitario</th></tr></thead>
      <tbody>{data.map((a, k) => <tr key={a.id}><td className="td"><Link className="underline" href={`/apus/${a.id}`}>{a.clave}</Link></td><td className="td">{a.descripcion}</td><td className="td">{a.unidad}</td><td className="td text-right">{mxn(pus[k].data)}</td></tr>)}</tbody></table>}</div>);
}
