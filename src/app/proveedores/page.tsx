import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import Carga from "./Carga";
import { enviarALista, vincular } from "./actions";

const caja = "border rounded px-2 py-1 bg-transparent", boton = "border rounded px-3 py-1";
export default async function Proveedores({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const { sb, canWrite } = await ctx();
  const [sin, { data: listas }, ins] = await Promise.all([
    sb.from("proveedor_precios").select("proveedor_id,codigo,descripcion,unidad,precio,proveedores(nombre)", { count: "exact" }).is("insumo_id", null).order("descripcion").limit(50),
    sb.from("listas_precios").select("id,nombre").is("publicada_at", null),
    todas<{ clave: string; descripcion: string; unidad: string }>((a, b) => sb.from("insumos").select("clave,descripcion,unidad").order("clave").order("id").range(a, b))]);
  if (sin.error) return <p>Falta correr la migración 0021_proveedores.sql en Supabase.</p>;
  if (!canWrite) return <p>No tienes permiso para editar proveedores.</p>;
  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">Proveedores</h1>
    {msg && <p role="status" className="border rounded p-2">{msg}</p>}
    <p>Columnas: codigo (o clave), descripcion, unidad, precio, fecha, referencia. Precios sin IVA.</p>
    <Carga />
    <form action={enviarALista} className="flex gap-2"><select name="lista" required aria-label="Lista en borrador" className={caja}>{listas?.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select>
      <button className={boton} disabled={!listas?.length}>Enviar precios a la lista en borrador</button></form>
    <h2 className="font-semibold">Sin vincular: {sin.count ?? 0}{(sin.count ?? 0) > 50 && " (se muestran 50)"}</h2>
    <p>Factor: por cuánto se multiplica el precio del proveedor para llegar a tu unidad. Si vende por millar y usas pieza, es 0.001.</p>
    <datalist id="insumos">{ins.map(i => <option key={i.clave} value={i.clave}>{i.descripcion} ({i.unidad})</option>)}</datalist>
    {(sin.data as any[]).map(p => <form key={`${p.proveedor_id}${p.codigo}`} action={vincular} className="flex flex-wrap gap-2 items-center border-t pt-2">
      <input type="hidden" name="proveedor" value={p.proveedor_id} /><input type="hidden" name="codigo" value={p.codigo} />
      <span>{p.proveedores?.nombre}: {p.descripcion || p.codigo} · {p.unidad} · ${Number(p.precio).toFixed(2)}</span>
      <input name="clave" list="insumos" required placeholder="Clave del insumo" aria-label="Clave del insumo" className={caja} />
      <input name="factor" type="number" step="any" min="0" defaultValue="1" required aria-label="Factor" className={caja} /><button className={boton}>Vincular</button></form>)}
  </div>;
}
