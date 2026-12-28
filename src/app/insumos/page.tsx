import Link, { Buscador, Enviar } from "@/components/Navegacion";
import { ctx } from "@/lib/org";
import { crearInsumo, editarInsumo } from "../actions";
import { DelBtn } from "@/components/DelBtn";
import { mxn, TIPOS } from "@/lib/fmt";
import { IconEdit } from "@/components/icons";
import { Ventana } from "@/components/Ventana";
type SP = { q?: string; tipo?: string; editar?: string; error?: string };
function Campos({ i }: { i?: { tipo: string; clave: string; descripcion: string; unidad: string; precio: number; fsr: number | null } }) {
  return <div className="grid grid-cols-2 gap-3 text-sm">
    <label>Tipo<select name="tipo" defaultValue={i?.tipo} className="inp">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <label>Clave<input name="clave" defaultValue={i?.clave} className="inp" required maxLength={40} /></label>
    <label className="col-span-2">Descripción<input name="descripcion" defaultValue={i?.descripcion} className="inp" required maxLength={300} /></label>
    <label>Unidad<input name="unidad" defaultValue={i?.unidad} className="inp" required maxLength={20} placeholder="m3, kg, jor" /></label>
    <label>Precio, sin IVA<input name="precio" type="number" step="0.0001" min="0" defaultValue={i?.precio} className="inp" required /></label>
    <label className="solo-mano-obra col-span-2">Factor de salario real (FSR)<input name="fsr" type="number" step="0.0001" min="1" max="5" defaultValue={i?.fsr ?? undefined} className="inp" /><span className="text-slate-600">Si lo dejas vacío es 1. Puedes calcularlo en la pestaña «Salario real (FSR)».</span></label></div>;
}
export default async function Insumos({ searchParams }: { searchParams: Promise<SP> }) {
  const { q = "", tipo = "", editar, error } = await searchParams;
  const { sb, canWrite } = await ctx();
  let query = sb.from("insumos").select("*").order("tipo").order("clave").limit(1000);
  // Quita caracteres que rompen el filtro de PostgREST
  const busca = q.replace(/[,()*%\\]/g, " ").trim().slice(0, 100);
  if (busca) query = query.or(`clave.ilike.%${busca}%,descripcion.ilike.%${busca}%`);
  if (tipo in TIPOS) query = query.eq("tipo", tipo);
  const { data } = await query;
  const filtros = new URLSearchParams({ ...(q && { q }), ...(tipo && { tipo }) }).toString();
  const aqui = "/insumos" + (filtros ? `?${filtros}` : "");
  const conEditar = (id: string) => `/insumos?${new URLSearchParams({ ...(q && { q }), ...(tipo && { tipo }), editar: id })}#i-${id}`;
  return (<div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Catálogo de insumos</h1>
    {canWrite && <Ventana titulo="Nuevo insumo" guardar="Guardar" otro accion={crearInsumo}><Campos /></Ventana>}</div>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    <Buscador ruta="/insumos" className="flex flex-wrap gap-2 items-center" autoComplete="off">
      <input name="q" defaultValue={q} className="inp max-w-xs" placeholder="Buscar por clave o descripción" aria-label="Buscar insumo" />
      <select name="tipo" defaultValue={tipo} className="inp max-w-[12rem]" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>
        {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <button className="btn2">Buscar</button>
      {(q || tipo) && <Link href="/insumos" className="underline text-sm">Quitar filtros</Link>}
      <span className="text-sm text-slate-600">{data?.length ?? 0} insumos</span></Buscador>
    {!data?.length ? <p>{q || tipo ? "Ningún insumo coincide con la búsqueda." : "Aún no hay insumos. Agrega el primero con «Nuevo insumo»."}</p> :
    <div className="bg-white border border-line rounded-md px-3 pb-1 overflow-x-auto"><table className="w-full"><thead><tr><th className="th hidden sm:table-cell">Clave</th><th className="th">Descripción</th><th className="th hidden sm:table-cell">Tipo</th><th className="th hidden sm:table-cell">Unidad</th><th className="th text-right">Precio</th><th className="th text-right hidden sm:table-cell" title="Factor de salario real (solo mano de obra)">FSR</th><th className="th"><span className="sr-only">Acciones</span></th></tr></thead>
      <tbody>{data.map(i => canWrite && editar === i.id ?
        <tr key={i.id} id={`i-${i.id}`}><td colSpan={7} className="td !pr-0"><form action={editarInsumo} autoComplete="off" className="space-y-3 bg-paper rounded-md p-3 my-1"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="volver" value={`${aqui}#i-${i.id}`} />
          <Campos i={i} /><div className="flex gap-2"><Enviar className="btn">Guardar cambios</Enviar><Link href={`${aqui}#i-${i.id}`} className="btn2">Cancelar</Link></div></form></td></tr> :
        <tr key={i.id} id={`i-${i.id}`} className="hover:bg-paper"><td className="td whitespace-nowrap hidden sm:table-cell">{i.clave}</td><td className="td">{i.descripcion}<div className="sm:hidden text-sm text-slate-600">{i.clave} · {TIPOS[i.tipo]} · {i.unidad}</div></td><td className="td hidden sm:table-cell">{TIPOS[i.tipo]}</td><td className="td hidden sm:table-cell">{i.unidad}</td>
          <td className="td text-right">{mxn(i.precio)}{i.tipo === "mano_obra" && Number(i.fsr ?? 1) !== 1 && <div className="text-xs text-slate-600">Real: {mxn(i.precio * i.fsr)}</div>}</td>
          <td className="td text-right hidden sm:table-cell">{i.tipo === "mano_obra" ? Number(i.fsr ?? 1).toFixed(4) : ""}</td>
          <td className="td !pr-0">{canWrite && <div className="flex flex-col sm:flex-row justify-end items-end"><Link href={conEditar(i.id)} className="icon-btn" title="Editar" aria-label={`Editar ${i.clave}`}><IconEdit /></Link><DelBtn tabla="insumos" id={i.id} volver="/insumos" que={`el insumo ${i.clave}`} /></div>}</td></tr>)}</tbody></table></div>}</div>);
}
