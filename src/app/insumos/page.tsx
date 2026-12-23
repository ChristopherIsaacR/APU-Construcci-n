import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearInsumo, editarInsumo } from "../actions";
import { DelBtn } from "@/components/DelBtn";
import { mxn, TIPOS } from "@/lib/fmt";
import { IconCheck, IconEdit, IconPlus, IconX } from "@/components/icons";
type SP = { q?: string; tipo?: string; editar?: string; error?: string };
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
  return (<div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Catálogo de insumos</h1>
    {canWrite && <div className="flex flex-wrap gap-2"><Link href="/insumos/fsr" className="btn2" title="Cuánto cuesta de verdad la mano de obra, con IMSS, Infonavit y prestaciones">Calcular FSR</Link><Link href="/insumos/maquinaria" className="btn2" title="Cuánto cuesta cada hora de una máquina, propia o rentada">Costo de maquinaria</Link><Link href="/insumos/precios" className="btn2">Actualizar precios de golpe</Link></div>}</div>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {canWrite && <form action={crearInsumo} autoComplete="off" className="grid sm:grid-cols-7 gap-2 bg-white p-3 border border-line">
      <select name="tipo" className="inp">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input name="clave" className="inp" placeholder="Clave" required /><input name="descripcion" className="inp sm:col-span-2" placeholder="Descripción" required />
      <input name="unidad" className="inp" placeholder="Unidad (m3, kg, jor)" required />
      <input name="precio" type="number" step="0.0001" min="0" className="inp" placeholder="Precio" required />
      <input name="fsr" type="number" step="0.0001" min="1" max="5" className="inp" placeholder="FSR (mano de obra)" title="Factor de salario real. Solo para mano de obra; si lo dejas vacío es 1" />
      <button className="btn sm:col-span-7 inline-flex items-center justify-center gap-1.5"><IconPlus />Agregar insumo</button></form>}
    <form className="flex flex-wrap gap-2 items-center" role="search" autoComplete="off">
      <input name="q" defaultValue={q} className="inp max-w-xs" placeholder="Buscar por clave o descripción" aria-label="Buscar insumo" />
      <select name="tipo" defaultValue={tipo} className="inp max-w-[12rem]" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>
        {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <button className="btn2">Buscar</button>
      {(q || tipo) && <Link href="/insumos" className="underline text-sm">Quitar filtros</Link>}
      <span className="text-sm text-slate-600">{data?.length ?? 0} insumos</span></form>
    {!data?.length ? <p>{q || tipo ? "Ningún insumo coincide con la búsqueda." : "Aún no hay insumos. Agrega el primero con el formulario."}</p> :
    <table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Descripción</th><th className="th">Tipo</th><th className="th">Unidad</th><th className="th text-right">Precio</th><th className="th text-right" title="Factor de salario real (solo mano de obra)">FSR</th><th /></tr></thead>
      <tbody>{data.map(i => canWrite && editar === i.id ?
        <tr key={i.id} id={`i-${i.id}`} className="bg-white">
          <td className="td"><input form="editar-insumo" name="clave" defaultValue={i.clave} className="inp" required maxLength={40} aria-label="Clave" /></td>
          <td className="td"><input form="editar-insumo" name="descripcion" defaultValue={i.descripcion} className="inp" required maxLength={300} aria-label="Descripción" /></td>
          <td className="td"><select form="editar-insumo" name="tipo" defaultValue={i.tipo} className="inp" aria-label="Tipo">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
          <td className="td"><input form="editar-insumo" name="unidad" defaultValue={i.unidad} className="inp w-20" required maxLength={20} aria-label="Unidad" /></td>
          <td className="td"><input form="editar-insumo" name="precio" type="number" step="0.0001" min="0" defaultValue={i.precio} className="inp w-28 text-right" required aria-label="Precio" /></td>
          <td className="td"><input form="editar-insumo" name="fsr" type="number" step="0.0001" min="1" max="5" defaultValue={i.fsr ?? 1} className="inp w-20 text-right" aria-label="FSR" title="Solo aplica a mano de obra" /></td>
          <td className="td whitespace-nowrap"><form id="editar-insumo" action={editarInsumo} className="inline"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="volver" value={`${aqui}#i-${i.id}`} />
            <button className="icon-btn bg-ink text-white hover:bg-black" title="Guardar cambios" aria-label="Guardar cambios"><IconCheck /></button></form><Link href={`${aqui}#i-${i.id}`} className="icon-btn ml-1" title="Cancelar" aria-label="Cancelar"><IconX /></Link></td>
        </tr> :
        <tr key={i.id} id={`i-${i.id}`}><td className="td">{i.clave}</td><td className="td">{i.descripcion}</td><td className="td">{TIPOS[i.tipo]}</td><td className="td">{i.unidad}</td>
          <td className="td text-right">{mxn(i.precio)}{i.tipo === "mano_obra" && Number(i.fsr ?? 1) !== 1 && <div className="text-xs text-slate-600">Real: {mxn(i.precio * i.fsr)}</div>}</td>
          <td className="td text-right">{i.tipo === "mano_obra" ? Number(i.fsr ?? 1).toFixed(4) : ""}</td>
          <td className="td">{canWrite && <div className="flex gap-1"><Link href={conEditar(i.id)} className="icon-btn" title="Editar" aria-label={`Editar ${i.clave}`}><IconEdit /></Link><DelBtn tabla="insumos" id={i.id} volver="/insumos" que={`el insumo ${i.clave}`} /></div>}</td></tr>)}</tbody></table>}</div>);
}
