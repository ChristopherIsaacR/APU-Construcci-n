import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearApu } from "../actions";
import { mxn, TIPOS_APU } from "@/lib/fmt";
import { IconPlus } from "@/components/icons";
export default async function Apus({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { sb, canWrite } = await ctx();
  const { data } = await sb.from("apus").select("id,clave,descripcion,unidad,tipo").order("tipo").order("clave").limit(500);
  // Conceptos: precio unitario. Básicos y cuadrillas: costo directo (se usan dentro de otras matrices sin sobrecostos)
  const precios = await Promise.all((data ?? []).map(a => sb.rpc(a.tipo === "concepto" ? "apu_precio_unitario" : "apu_costo_directo", { p_apu: a.id })));
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Matrices de APU</h1>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {canWrite && <form action={crearApu} className="grid sm:grid-cols-5 gap-2 bg-white p-3 border border-line">
      <select name="tipo" className="inp" aria-label="Tipo de matriz" title="Concepto: va al presupuesto. Básico: mortero, concreto hecho en obra. Cuadrilla: grupo de trabajadores por jornada.">
        {Object.entries(TIPOS_APU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input name="clave" className="inp" placeholder="Clave" required /><input name="descripcion" className="inp sm:col-span-2" placeholder="Concepto (ej. Muro de block 15 cm)" required />
      <input name="unidad" className="inp" placeholder="Unidad (m2, m3, jor)" required />
      <button className="btn sm:col-span-5 inline-flex items-center justify-center gap-1.5"><IconPlus />Crear matriz</button>
      <p className="sm:col-span-5 text-sm text-slate-600"><b>Concepto</b>: lo que va al presupuesto. <b>Básico</b>: mezcla que se usa en otras matrices (mortero, concreto hecho en obra). <b>Cuadrilla</b>: grupo de trabajadores por jornada (1 oficial + 1 peón), con unidad <i>jor</i>.</p></form>}
    {!data?.length ? <p>Todavía no tienes matrices. Crea la primera arriba.</p> :
    <table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Concepto</th><th className="th">Tipo</th><th className="th">Unidad</th><th className="th text-right">Precio</th></tr></thead>
      <tbody>{data.map((a, k) => <tr key={a.id}><td className="td"><Link className="underline" href={`/apus/${a.id}`}>{a.clave}</Link></td><td className="td">{a.descripcion}</td>
        <td className="td">{TIPOS_APU[a.tipo] ?? "Concepto"}</td><td className="td">{a.unidad}</td>
        <td className="td text-right">{mxn(precios[k].data)}{a.tipo !== "concepto" && <div className="text-xs text-slate-600">costo directo</div>}</td></tr>)}</tbody></table>}</div>);
}
