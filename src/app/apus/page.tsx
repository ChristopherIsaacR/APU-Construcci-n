import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearApu } from "../actions";
import { mxn, TIPOS_APU } from "@/lib/fmt";
import { IconPlus } from "@/components/icons";
import { BorrarVacias } from "@/components/BorrarVacias";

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
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Matrices de APU</h1>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {canWrite && <form action={crearApu} className="grid sm:grid-cols-5 gap-2 bg-white p-3 border border-line">
      <select name="tipo" className="inp" aria-label="Tipo de matriz" title="Concepto: va al presupuesto. Básico: mortero, concreto hecho en obra. Cuadrilla: grupo de trabajadores por jornada.">
        {Object.entries(TIPOS_APU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input name="clave" className="inp" placeholder="Clave" required /><input name="descripcion" className="inp sm:col-span-2" placeholder="Concepto (ej. Muro de block 15 cm)" required maxLength={3000} />
      <input name="unidad" className="inp" placeholder="Unidad (m2, m3, jor)" required />
      <button className="btn sm:col-span-5 inline-flex items-center justify-center gap-1.5"><IconPlus />Crear matriz</button>
      <p className="sm:col-span-5 text-sm text-slate-600"><b>Concepto</b>: lo que va al presupuesto. <b>Básico</b>: mezcla que se usa en otras matrices (mortero, concreto hecho en obra). <b>Cuadrilla</b>: grupo de trabajadores por jornada (1 oficial + 1 peón), con unidad <i>jor</i>.</p></form>}
    {(total > 10 || q || n > 1) && <form className="flex flex-wrap items-center gap-2"><input name="q" defaultValue={q} className="inp max-w-sm" placeholder="Buscar por clave o descripción" aria-label="Buscar matriz" /><button className="btn2">Buscar</button>
      <span className="text-sm text-slate-600">{total} {total === 1 ? "matriz" : "matrices"}</span>{q && <Link className="text-sm underline" href="/apus">Ver todas</Link>}</form>}
    {!!vacias?.length && <BorrarVacias vacias={vacias} />}
    {!data?.length ? <p>{q ? `No hay matrices con «${q.slice(0, 60)}».` : "Todavía no tienes matrices. Crea la primera arriba."}</p> :
    <table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Concepto</th><th className="th">Tipo</th><th className="th">Unidad</th><th className="th text-right">Precio</th></tr></thead>
      <tbody>{data.map((a, k) => <tr key={a.id}><td className="td"><Link className="underline" href={`/apus/${a.id}`}>{a.clave}</Link></td><td className="td"><div className="line-clamp-3" title={a.descripcion}>{a.descripcion}</div></td>
        <td className="td">{TIPOS_APU[a.tipo] ?? "Concepto"}</td><td className="td">{a.unidad}</td>
        <td className="td text-right">{mxn(precios[k].data)}{a.tipo !== "concepto" && <div className="text-xs text-slate-600">costo directo</div>}</td></tr>)}</tbody></table>}
    {total > POR_PAGINA && <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">{n > 1 && <Link className="btn2" href={liga(n - 1)}>Anterior</Link>}
      <span>Página {n} de {Math.ceil(total / POR_PAGINA)}</span>{n * POR_PAGINA < total && <Link className="btn2" href={liga(n + 1)}>Siguiente</Link>}</nav>}</div>);
}
