import Link, { Buscador } from "@/components/Navegacion";
import { ctx } from "@/lib/org";
import { crearApu } from "../actions";
import { mxn, TIPOS_APU } from "@/lib/fmt";
import { Ventana } from "@/components/Ventana";
import { BorrarVacias } from "@/components/BorrarVacias";

const AYUDA = [["concepto", "lo que va al presupuesto."], ["basico", "mezcla que se usa en otras matrices, como mortero o concreto hecho en obra."], ["cuadrilla", "grupo de trabajadores por jornada, como 1 oficial + 1 peón. Su unidad es jor."]];
const POR_PAGINA = 100; // el precio de cada matriz se calcula al abrir la página
export default async function Apus({ searchParams }: { searchParams: Promise<{ error?: string; q?: string; pag?: string }> }) {
  const { error, q = "", pag } = await searchParams;
  const { sb, canWrite } = await ctx();
  const n = Math.max(1, Math.floor(Number(pag)) || 1), de = (n - 1) * POR_PAGINA;
  let query = sb.from("apus").select("id,clave,descripcion,unidad,tipo", { count: "exact" }).order("tipo").order("clave").range(de, de + POR_PAGINA - 1);
  const busca = q.replace(/[,()*%\\]/g, " ").trim().slice(0, 100); // quita caracteres que rompen el filtro de PostgREST
  if (busca) query = query.or(`clave.ilike.%${busca}%,descripcion.ilike.%${busca}%`);
  // apus_vacias llega con la migración 0008; sin ella la página funciona igual
  const [{ data, count }, { data: vacias }] = await Promise.all([query, canWrite ? sb.from("apus_vacias").select("id,clave").order("clave").limit(1000) : { data: null }]);
  const total = count ?? 0, liga = (x: number) => `/apus?${new URLSearchParams({ ...(q && { q }), pag: String(x) })}`;
  // Conceptos: precio unitario. Básicos y cuadrillas: costo directo (se usan dentro de otras matrices sin sobrecostos)
  const precios = await Promise.all((data ?? []).map(a => sb.rpc(a.tipo === "concepto" ? "apu_precio_unitario" : "apu_costo_directo", { p_apu: a.id })));
  return (<div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Matrices de APU</h1>
    {canWrite && <Ventana titulo="Nueva matriz" guardar="Crear matriz" accion={crearApu}>
      <fieldset className="space-y-2 text-sm"><legend className="mb-1">Tipo</legend>{AYUDA.map(([k, t], n) => <label key={k} className="flex gap-2"><input type="radio" name="tipo" value={k} defaultChecked={!n} className="mt-1 shrink-0 accent-navy" /><span><b>{TIPOS_APU[k]}</b>: {t}</span></label>)}</fieldset>
      <div className="grid sm:grid-cols-2 gap-3 text-sm"><label>Clave<input name="clave" className="inp" required maxLength={40} placeholder="Ej. MUR-01" /></label><label>Unidad<input name="unidad" className="inp" required maxLength={20} placeholder="m2, m3, jor" /></label></div>
      <label className="block text-sm">Descripción<textarea name="descripcion" rows={3} className="inp" required maxLength={3000} placeholder="Ej. Muro de block 15 cm" /></label></Ventana>}</div>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {(total > 10 || q || n > 1) && <Buscador ruta="/apus" className="flex flex-wrap items-center gap-2"><input name="q" defaultValue={q} className="inp max-w-sm" placeholder="Buscar por clave o descripción" aria-label="Buscar matriz" /><button className="btn2">Buscar</button>
      <span className="text-sm text-slate-600">{total} {total === 1 ? "matriz" : "matrices"}</span>{q && <Link className="text-sm underline" href="/apus">Ver todas</Link>}</Buscador>}
    {!!vacias?.length && <BorrarVacias vacias={vacias} />}
    {!data?.length ? <p>{q ? `No hay matrices con «${q.slice(0, 60)}».` : "Todavía no tienes matrices. Crea la primera con «Nueva matriz»."}</p> :
    <div className="bg-white border border-line rounded-md px-3 pb-1 overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Concepto</th><th className="th hidden sm:table-cell">Tipo</th><th className="th hidden sm:table-cell">Unidad</th><th className="th text-right !pr-0">Precio</th></tr></thead>
      <tbody>{data.map((a, k) => <tr key={a.id} className="align-top hover:bg-paper"><td className="td"><Link className="underline" href={`/apus/${a.id}`}>{a.clave}</Link></td><td className="td"><div className="line-clamp-3" title={a.descripcion}>{a.descripcion}</div><div className="sm:hidden text-sm text-slate-600">{TIPOS_APU[a.tipo] ?? "Concepto"} · {a.unidad}</div></td>
        <td className="td hidden sm:table-cell">{TIPOS_APU[a.tipo] ?? "Concepto"}</td><td className="td hidden sm:table-cell">{a.unidad}</td>
        <td className="td text-right !pr-0">{mxn(precios[k].data)}{a.tipo !== "concepto" && <div className="text-xs text-slate-600">costo directo</div>}</td></tr>)}</tbody></table></div>}
    {total > POR_PAGINA && <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">{n > 1 && <Link className="btn2" href={liga(n - 1)}>Anterior</Link>}
      <span>Página {n} de {Math.ceil(total / POR_PAGINA)}</span>{n * POR_PAGINA < total && <Link className="btn2" href={liga(n + 1)}>Siguiente</Link>}</nav>}</div>);
}
