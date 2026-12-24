import { ctx } from "@/lib/org";
import { calcularExplosion, todas } from "@/lib/explosion";
import { estadoPrecio } from "@/lib/listas";
import { SOBRE } from "@/lib/analisis";
import { asignarLista, guardarPorcentajes, capturarPrecio, cargarPrecios, crearLista, publicarLista } from "./actions";

const caja = "border rounded px-2 py-1 bg-transparent", boton = "border rounded px-3 py-1";
export default async function Precios({ searchParams }: { searchParams: Promise<{ msg?: string; obra?: string }> }) {
  const { msg, obra } = await searchParams;
  const { sb, canWrite } = await ctx();
  const [{ data: listas, error }, { data: obras }] = await Promise.all([
    sb.from("listas_precios").select("*").order("region").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("created_at", { ascending: false }).limit(200)]);
  if (error) return <p>Falta correr la migración 0017_listas_precios.sql en Supabase.</p>;
  const resumen = new Map(await Promise.all((listas ?? []).map(async l => {
    const ps = await todas<any>((a, b) => sb.from("precios").select("proveedor,referencia,cotizado_el").eq("lista_id", l.id).order("insumo_id").range(a, b));
    return [l.id, `${ps.length} precios, ${ps.filter(p => estadoPrecio(p) === "validado").length} validados`] as const;
  })));
  const sel = obras?.find(o => o.id === obra);
  const x = sel?.lista_id ? await calcularExplosion(sb, sel.id) : null;
  const conceptos = sel ? (await todas<any>((a, b) => sb.from("budget_items").select("id,apu_id,apus(clave)").eq("project_id", sel.id).order("id").range(a, b))) : [];
  const faltan = x?.renglones.filter(r => !(r.precio > 0)) ?? [];

  return <div className="space-y-6">
    <h1 className="text-xl font-semibold">Precios por región</h1>
    {msg && <p role="status" className="border rounded p-2">{msg}</p>}
    {canWrite && <form action={crearLista} className="flex flex-wrap gap-2">
      <select name="region" className={caja}><option value="puebla">Puebla</option><option value="tlaxcala">Tlaxcala</option></select>
      <input name="nombre" required placeholder="Nombre, p. ej. 2027-01" className={caja} /><button className={boton}>Crear lista</button></form>}
    <ul className="space-y-3">{listas?.map(l => <li key={l.id} className="border rounded p-3">
      <b>{l.region === "puebla" ? "Puebla" : "Tlaxcala"} · {l.nombre}</b> — {resumen.get(l.id)} · {l.publicada_at ? "publicada" : "borrador"}
      {canWrite && !l.publicada_at && <div className="flex flex-wrap gap-3 mt-2">
        <form action={cargarPrecios} className="flex gap-2"><input type="hidden" name="lista" value={l.id} /><input type="file" name="archivo" accept=".csv" required /><button className={boton}>Cargar CSV</button></form>
        <form action={publicarLista}><input type="hidden" name="lista" value={l.id} /><button className={boton}>Publicar</button></form></div>}
    </li>)}</ul>
    <h2 className="font-semibold">Lista de cada obra</h2>
    <ul className="space-y-2">{obras?.map(o => <li key={o.id} className="flex flex-wrap gap-2 items-center">
      <a className="underline" href={`/precios?obra=${o.id}`}>{o.nombre}</a>
      <form action={asignarLista} className="flex gap-2"><input type="hidden" name="obra" value={o.id} />
        <select name="lista" defaultValue={o.lista_id ?? ""} className={caja}><option value="">Precios del catálogo</option>
          {listas?.filter(l => l.publicada_at).map(l => <option key={l.id} value={l.id}>{l.region} · {l.nombre}</option>)}</select>
        {canWrite && <button className={boton}>Asignar</button>}</form></li>)}</ul>
    {sel && x && <section className="space-y-2"><h2 className="font-semibold">{faltan.length ? `Faltan ${faltan.length} precios en ${sel.nombre}` : `${sel.nombre}: no faltan precios`}</h2>
      {canWrite && faltan.map(r => <form key={r.id} action={capturarPrecio} className="flex flex-wrap gap-2 items-center">
        <input type="hidden" name="obra" value={sel.id} /><input type="hidden" name="lista" value={sel.lista_id!} /><input type="hidden" name="insumo" value={r.id} />
        <span>{r.clave} · {r.descripcion} ({r.unidad}){r.tipo === "mano_obra" && ", salario base"}</span>
        <input name="precio" type="number" step="0.0001" min="0.0001" required placeholder="Precio sin IVA" className={caja} />
        <input name="proveedor" placeholder="Proveedor" className={caja} /><input name="referencia" placeholder="Folio de cotización" className={caja} />
        <input name="cotizado_el" type="date" className={caja} /><button className={boton}>Guardar</button></form>)}</section>}
    {sel && <section className="space-y-2"><h2 className="font-semibold">Porcentajes de {sel.nombre}</h2>
      <p>Vacío = el de cada matriz. Lo que captures aquí manda sobre las matrices y la calculadora de indirectos.</p>
      {canWrite && <form key={sel.id} action={guardarPorcentajes} className="flex flex-wrap gap-2 items-end"><input type="hidden" name="obra" value={sel.id} />
        {SOBRE.map(([k, t]) => <label key={k} className="flex flex-col">{t} %<input name={k} type="number" min="0" max="100" step="0.001" defaultValue={sel[k] ?? ""} className={caja} /></label>)}
        <button className={boton}>Guardar</button></form>}
      <h2 className="font-semibold">Tarjetas APU con los precios de esta obra</h2>
      <p>Muestran las matrices de hoy, aunque la obra ya esté entregada.</p>
      <ul className="flex flex-wrap gap-3">{conceptos.map(c => <li key={c.id}><a className="underline" href={`/apus/${c.apu_id}/imprimir?obra=${sel.id}`}>{c.apus?.clave}</a></li>)}</ul></section>}
  </div>;
}
