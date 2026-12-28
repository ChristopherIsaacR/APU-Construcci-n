import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { faltaMigracion } from "@/lib/entrega";
import { hoyMx, type Cotizacion } from "@/lib/cotizador";
import { materialesPara } from "@/lib/cargarCotizador";
import { Cotizador } from "@/components/Cotizador";

export default async function PaginaCotizador({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const pide = (await searchParams).obra ?? "", id = /^[0-9a-f-]{36}$/.test(String(pide)) ? String(pide) : undefined;
  const { sb, canWrite } = await ctx();
  const { error } = await sb.from("cotizaciones_actuales").select("id").limit(1);
  if (error) console.error("[Cotizador] leer:", error.message);
  const [r, { data: obras }, filas] = await Promise.all([materialesPara(sb, id), sb.from("projects").select("id,nombre").order("created_at", { ascending: false }).limit(500),
    error ? [] : todas<Cotizacion>((a, b) => sb.from("cotizaciones_actuales").select("id,insumo_id,proveedor,capturado,contenido,presentacion,con_iva,precio,fecha,vence,nota").order("insumo_id").order("id").range(a, b))]);
  const cotizaciones = filas.map(c => ({ ...c, capturado: Number(c.capturado), contenido: Number(c.contenido), precio: Number(c.precio) }));
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="max-w-2xl"><h1 className="text-2xl font-bold">Cotizador de materiales</h1>
        <p className="text-sm text-slate-600">Guarda lo que cobra cada proveedor. Se usa el más barato vigente, y con ese precio se actualizan solas las matrices y las obras que no has entregado.</p></div></div>
    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error) ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>0017_cotizador.sql</b> en el editor SQL de Supabase y recarga esta página.</p></> : <><b className="text-red-800">No se pudieron leer las cotizaciones.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : <Cotizador key={id ?? "todas"} insumos={r.insumos} cotizaciones={cotizaciones} obras={obras ?? []} obra={r.obra ? id! : ""} hoy={hoyMx()} edita={canWrite} />}
  </div>;
}
