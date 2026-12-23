import Link from "next/link";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { cargarMembretes } from "@/lib/membretes";
import { cargarObras, estadoDe, ESTADOS, type Estado } from "@/lib/obras";
import { BuscarAnalisis } from "@/components/BuscarAnalisis";
import { TarjetaObra } from "@/components/TarjetaObra";
import { crearOrg, crearProyecto } from "./actions";

const POR_PAGINA = 20;
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; estado?: string; pag?: string }> }) {
  const { error, estado, pag } = await searchParams;
  const { sb, org, orgName, canWrite } = await ctx();
  if (!org) return (<form action={crearOrg} className="max-w-sm space-y-3"><h1 className="text-2xl font-bold">Crea tu empresa</h1>
    <p>Será el espacio donde guardas tus insumos, matrices y presupuestos.</p>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">No se pudo crear: {error.slice(0, 200)}</p>}
    <input name="name" className="inp" placeholder="Nombre de la empresa" required minLength={2} /><button className="btn">Crear empresa</button></form>);

  const [{ obras, falta }, membretes] = await Promise.all([cargarObras(sb), cargarMembretes(sb)]);
  const filtro = estado && Object.hasOwn(ESTADOS, estado) ? estado as Estado : null, cuantas = (e: Estado) => obras.filter(o => estadoDe(o) === e).length;
  const ver = filtro ? obras.filter(o => estadoDe(o) === filtro) : obras, paginas = Math.max(1, Math.ceil(ver.length / POR_PAGINA)), n = Math.min(paginas, Math.max(1, Math.floor(Number(pag)) || 1));
  const liga = (e: Estado | null, p = 1) => `/?${new URLSearchParams({ ...(e && { estado: e }), ...(p > 1 && { pag: String(p) }) })}`;
  const contratado = obras.reduce((s, o) => s + (o.entregado ? o.total : 0), 0), porCobrar = obras.reduce((s, o) => s + o.estimado - o.cobrado, 0);
  const chip = (e: Estado | null, t: string, c: number) => <Link key={t} href={liga(e)} aria-current={filtro === e ? "page" : undefined} className={`rounded-sm border px-2.5 py-1 text-sm ${filtro === e ? "bg-ink text-white border-ink" : "bg-white border-line hover:border-ink"}`}>{t} ({c})</Link>;

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-bold">Obras</h1><p className="text-sm text-slate-600">{orgName}</p></div>
    {falta && <div role="alert" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm"><b>Falta un paso en la base de datos.</b><p>Corre la migración <b>0016_obras.sql</b> en el editor SQL de Supabase para ver los totales, el estado de cada obra y el buscador.</p></div>}
    {!falta && obras.length > 0 && <BuscarAnalisis />}
    {canWrite && <section className="bg-white border border-line p-3 space-y-2"><form action={crearProyecto} className="flex gap-2"><input name="nombre" className="inp" placeholder="Nombre de la obra nueva" aria-label="Nombre de la obra nueva" required maxLength={200} /><button className="btn whitespace-nowrap">Crear obra</button></form>
      <p className="text-sm">¿Te dieron un catálogo de conceptos en Excel? <Link className="underline font-medium" href="/proyectos/importar">Crea la obra a partir del catálogo</Link></p></section>}
    {!obras.length ? <p>Todavía no hay obras. Crea la primera con su nombre.</p> : <>
      {!falta && <><dl className="bg-white border-l-4 border-hard p-4 grid sm:grid-cols-3 gap-4">
          <div><dt className="text-sm text-slate-600">Obras</dt><dd className="font-bold text-lg">{obras.length}</dd></div>
          <div><dt className="text-sm text-slate-600">Total de las entregadas, con IVA</dt><dd className="font-bold text-lg">{mxn(contratado)}</dd></div>
          <div><dt className="text-sm text-slate-600">Estimaciones por cobrar</dt><dd className="font-bold text-lg">{mxn(porCobrar)}</dd></div></dl>
        <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">{chip(null, "Todas", obras.length)}{(Object.keys(ESTADOS) as Estado[]).map(e => chip(e, ESTADOS[e], cuantas(e)))}</nav></>}
      {!ver.length ? <p>No hay obras en este estado.</p> : <ul className="space-y-3">{ver.slice((n - 1) * POR_PAGINA, n * POR_PAGINA).map(o => <TarjetaObra key={o.id} o={o} sencilla={falta} edita={canWrite} membretes={membretes} />)}</ul>}
      {paginas > 1 && <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">{n > 1 && <Link className="btn2" href={liga(filtro, n - 1)}>Anterior</Link>}<span>Página {n} de {paginas}</span>{n < paginas && <Link className="btn2" href={liga(filtro, n + 1)}>Siguiente</Link>}</nav>}</>}
  </div>;
}
