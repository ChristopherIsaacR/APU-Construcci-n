import Link, { Enviar } from "@/components/Navegacion";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { cargarObras, estadoDe, ESTADOS, type Estado } from "@/lib/obras";
import { pasosDe } from "@/lib/pasos";
import { IconNext } from "@/components/icons";
import { BuscarAnalisis } from "@/components/BuscarAnalisis";
import { NuevaObra } from "@/components/NuevaObra";
import { COLUMNAS, TarjetaObra } from "@/components/TarjetaObra";
import { crearOrg } from "./actions";

const POR_PAGINA = 20;
// Lo que comparten todas las obras: nombre sencillo, nombre en el menú y para qué sirve
const CATALOGOS = [["/insumos", "Materiales y sueldos", "Insumos", "Lo que cuesta cada cosa"], ["/insumos/cotizador", "Proveedores", "Cotizador", "Quién te lo da más barato"], ["/apus", "Precios armados", "Matrices", "Trabajos que ya calculaste"], ["/importar", "Subir desde Excel", "Importar", "Si ya tienes tus listas"]];
const COMO = [["Haz la lista", "Escribe qué se va a hacer en la obra, o sube el Excel del cliente."], ["Pon los precios", "Di qué lleva cada trabajo. La app hace las cuentas y la IA te ayuda."], ["Entrega y cobra", "Descarga el PDF para tu cliente y cobra conforme avanzas."]];
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; estado?: string; pag?: string }> }) {
  const { error, estado, pag } = await searchParams;
  const { sb, org, orgName, canWrite } = await ctx();
  if (!org) return (<form action={crearOrg} className="max-w-sm space-y-3"><h1 className="text-2xl font-bold">Crea tu empresa</h1>
    <p>Será el espacio donde guardas tus insumos, matrices y presupuestos.</p>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">No se pudo crear: {error.slice(0, 200)}</p>}
    <input name="name" className="inp" placeholder="Nombre de la empresa" required minLength={2} /><Enviar className="btn">Crear empresa</Enviar></form>);

  const { obras, falta } = await cargarObras(sb);
  // La obra más reciente que no se ha terminado, y qué le sigue
  const pagada = (o: (typeof obras)[number]) => estadoDe(o) === "terminada" && o.estimado - o.cobrado < 0.01, actual = falta ? undefined : obras.find(o => !pagada(o));
  const ind = actual && canWrite && !actual.entregado ? (await sb.from("indirectos_calculos").select("id", { count: "exact", head: true }).eq("project_id", actual.id).gt("n", 0).is("deshecho_at", null)).count : 0;
  const paso = actual && pasosDe({ conceptos: actual.conceptos, sinPrecio: actual.sin_precio, indirectos: !!ind, programa: actual.programa, entregado: !!actual.entregado, estimaciones: actual.estimaciones, estimada: estadoDe(actual) === "terminada", pagada: false, edita: canWrite }).find(p => p.sigue);
  const filtro = estado && Object.hasOwn(ESTADOS, estado) ? estado as Estado : null, cuantas = (e: Estado) => obras.filter(o => estadoDe(o) === e).length;
  const ver = filtro ? obras.filter(o => estadoDe(o) === filtro) : obras, paginas = Math.max(1, Math.ceil(ver.length / POR_PAGINA)), n = Math.min(paginas, Math.max(1, Math.floor(Number(pag)) || 1));
  const liga = (e: Estado | null, p = 1) => `/?${new URLSearchParams({ ...(e && { estado: e }), ...(p > 1 && { pag: String(p) }) })}`;
  const contratado = obras.reduce((s, o) => s + (o.entregado ? o.total : 0), 0), porCobrar = obras.reduce((s, o) => s + o.estimado - o.cobrado, 0);
  const chip = (e: Estado | null, t: string, c: number) => <Link key={t} href={liga(e)} aria-current={filtro === e ? "page" : undefined} className={`rounded-md border px-2.5 py-1 text-sm ${filtro === e ? "bg-navy text-white border-navy" : "bg-white border-line hover:border-hard hover:text-hard-oscuro"}`}>{t} ({c})</Link>;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Tus obras</h1><p className="text-sm text-slate-600">{orgName}</p></div>{canWrite && obras.length > 0 && <NuevaObra />}</div>
    {falta && <div role="alert" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm"><b>Falta un paso en la base de datos.</b><p>Corre la migración <b>0016_obras.sql</b> en el editor SQL de Supabase para ver los totales, el estado de cada obra y el buscador.</p></div>}
    {actual && paso && <section aria-label="Lo que sigue" className="bg-white border-l-4 border-hard rounded-md p-4 flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-slate-600">Sigue con tu obra más reciente</p>
        <h2 className="text-xl font-bold text-navy">{actual.nombre}</h2><p>{paso.detalle}</p></div>
      <Link className="btn inline-flex items-center gap-1.5" href={`/proyectos/${actual.id}${paso.ruta}`}>Continuar<IconNext /></Link></section>}
    {!obras.length ? <section className="bg-white border border-line rounded-md p-6 space-y-6 text-center"><h2 className="text-xl font-bold text-navy">Empieza con tu primera obra</h2>
      <ol className="grid md:grid-cols-3 gap-6">{COMO.map(([t, d], i) => <li key={t} className="space-y-1"><span aria-hidden="true" className="paso paso-hecho !w-9 !h-9 !text-base">{i + 1}</span><h3 className="font-bold">{t}</h3><p className="text-sm text-slate-600">{d}</p></li>)}</ol>
      {canWrite && <NuevaObra />}</section> : <section aria-label="Lista de obras" className="space-y-3">
      {!falta && <><div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">{chip(null, "Todas", obras.length)}{(Object.keys(ESTADOS) as Estado[]).filter(e => cuantas(e) || filtro === e).map(e => chip(e, ESTADOS[e], cuantas(e)))}</nav>
          <dl className="flex gap-6 text-sm">{([["Entregado, con IVA", contratado], ["Por cobrar", porCobrar]] as const).map(([t, v]) => <div key={t}><dt className="text-slate-600">{t}</dt><dd className="font-bold text-base tabular-nums">{mxn(v)}</dd></div>)}</dl></div></>}
      {!ver.length ? <p>No hay obras en este estado.</p> : <div className="bg-white border border-line rounded-md overflow-hidden">
        {!falta && <div aria-hidden="true" className={`hidden px-4 py-2 text-sm text-slate-600 border-b-2 border-navy ${COLUMNAS}`}><span>Obra</span><span>Estado</span><span>Avance</span><span className="text-right">Por cobrar</span><span className="text-right">Total con IVA</span></div>}
        <ul className="divide-y divide-line">{ver.slice((n - 1) * POR_PAGINA, n * POR_PAGINA).map(o => <TarjetaObra key={o.id} o={o} sencilla={falta} />)}</ul></div>}
      {paginas > 1 && <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">{n > 1 && <Link className="btn2" href={liga(filtro, n - 1)}>Anterior</Link>}<span>Página {n} de {paginas}</span>{n < paginas && <Link className="btn2" href={liga(filtro, n + 1)}>Siguiente</Link>}</nav>}</section>}
    {!falta && obras.length > 0 && <BuscarAnalisis />}
    <section className="space-y-3 border-t border-line pt-6"><div><h2 className="text-lg font-bold text-navy">Tus precios guardados</h2><p className="text-sm text-slate-600">Sirven para todas tus obras.</p></div>
      <nav aria-label="Precios guardados" className="grid grid-cols-2 md:grid-cols-4 gap-3">{CATALOGOS.map(([a, t, n, d]) => <Link key={a} href={a} className="tarjeta bg-white border border-line rounded-md p-3 hover:border-hard focus-visible:outline-2 focus-visible:outline-hard"><span className="block font-bold text-navy">{t}</span><span className="block text-xs text-slate-500">{n}</span><span className="block text-sm text-slate-600 mt-1">{d}</span></Link>)}</nav></section>
  </div>;
}
