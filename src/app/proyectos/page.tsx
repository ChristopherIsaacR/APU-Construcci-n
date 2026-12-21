import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearProyecto } from "../actions";
export default async function Proyectos() {
  const { sb, canWrite } = await ctx();
  const { data } = await sb.from("projects").select("id,nombre,cliente,fecha").order("created_at", { ascending: false }).limit(200);
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Presupuestos</h1>
    {canWrite && <form action={crearProyecto} className="flex gap-2 bg-white p-3 border border-line"><input name="nombre" className="inp" placeholder="Nombre de la obra" required /><button className="btn whitespace-nowrap">Crear presupuesto</button></form>}
    {!data?.length ? <p>No hay presupuestos. Crea el primero con el nombre de la obra.</p> :
      <ul className="divide-y divide-line bg-white border border-line">{data.map(p => <li key={p.id} className="p-3"><Link className="underline font-medium" href={`/proyectos/${p.id}`}>{p.nombre}</Link>
        <div className="text-sm text-slate-600">{[p.cliente, p.fecha && new Date(`${p.fecha}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</div></li>)}</ul>}</div>);
}
