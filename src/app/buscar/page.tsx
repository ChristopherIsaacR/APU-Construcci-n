import Link from "@/components/Navegacion";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { faltaMigracion } from "@/lib/entrega";
import { cargarObras } from "@/lib/obras";
import { BuscarAnalisis } from "@/components/BuscarAnalisis";
import { UsarAnalisis } from "@/components/UsarAnalisis";

type Fila = { project_id: string | null; obra: string | null; fecha: string | null; entregado: boolean; apu_id: string; clave: string; descripcion: string; unidad: string; precio: number; hoy: number };
const LIMITE = 60;
export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").toString().slice(0, 200).trim();
  const { sb, canWrite } = await ctx();
  const [{ data, error }, { obras }] = await Promise.all([q ? sb.rpc("buscar_analisis", { p_q: q, p_limite: LIMITE }) : { data: [], error: null }, cargarObras(sb)]);
  if (error) console.error("[Buscar] leer:", error.message);
  const filas = (data ?? []) as Fila[], abiertas = obras.filter(o => !o.entregado).map(o => ({ id: o.id, nombre: o.nombre }));
  const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), palabras = llano(q).split(/\s+/).filter(Boolean);
  const nombres = palabras.length ? obras.filter(o => palabras.every(w => llano(`${o.nombre} ${o.cliente ?? ""}`).includes(w))).slice(0, 10) : [];
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><h1 className="text-2xl font-bold">Buscar en todas las obras</h1><Link className="btn2" href="/">Volver a obras</Link></div>
    <BuscarAnalisis q={q} />
    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error) ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>0016_obras.sql</b> en el editor SQL de Supabase y recarga esta página.</p></> : <><b className="text-red-800">No se pudo buscar.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : q && <>
      {nombres.length > 0 && <p className="text-sm"><b>Obras con ese nombre o cliente:</b> {nombres.map((o, i) => <span key={o.id}>{i > 0 && ", "}<Link className="underline" href={`/proyectos/${o.id}`}>{o.nombre}</Link></span>)}</p>}
      {!filas.length ? <p>No hay análisis con «{q}». Prueba con menos palabras, por ejemplo solo «block».</p> : <>
        <p className="text-sm text-slate-600">{filas.length >= LIMITE ? `Se muestran los primeros ${LIMITE}, de la obra más reciente a la más antigua. Agrega palabras para acercarte más.` : `${filas.length === 1 ? "1 análisis" : `${filas.length} análisis`}, de la obra más reciente a la más antigua.`}</p>
        <div className="overflow-x-auto bg-white border border-line rounded-md p-3"><table className="w-full min-w-[48rem] text-sm"><thead><tr><th className="th">Obra</th><th className="th">Análisis</th><th className="th">Unidad</th><th className="th text-right">Precio en esa obra</th><th className="th text-right">Precio hoy</th><th className="th" /></tr></thead>
          <tbody>{filas.map(f => <tr key={`${f.project_id} ${f.apu_id}`} className="align-top"><td className="td">{f.project_id ? <><Link className="underline" href={`/proyectos/${f.project_id}/analisis`}>{f.obra}</Link>{f.fecha && <div className="text-xs text-slate-600">{f.fecha.slice(0, 4)}</div>}</> : <span className="text-slate-600">Sin obra</span>}</td>
            <td className="td"><div className="line-clamp-3" title={f.descripcion}><Link className="underline font-medium" href={`/apus/${f.apu_id}`}>{f.clave}</Link> {f.descripcion}</div></td><td className="td">{f.unidad}</td>
            <td className="td text-right whitespace-nowrap font-medium">{f.project_id ? mxn(f.precio) : ""}{f.entregado && <div className="text-xs font-normal text-slate-600">entregado</div>}</td><td className="td text-right whitespace-nowrap">{Number(f.hoy) > 0 ? mxn(f.hoy) : <span className="text-amber-900">Sin precio</span>}</td>
            <td className="td">{canWrite && <UsarAnalisis apu={f.apu_id} clave={f.clave} unidad={f.unidad} obras={abiertas.filter(o => o.id !== f.project_id)} />}</td></tr>)}</tbody></table></div></>}</>}
  </div>;
}
