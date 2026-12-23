import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { GRUPOS } from "@/lib/analisis";
import { cantidadMx, cargarExplosion, cargos } from "@/lib/explosion";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { BarraImprimir } from "@/components/Imprimir";
import { Hoja } from "@/components/Hoja";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Explosión de insumos - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirExplosion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ empresa?: string }> }) {
  const { id } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [e, ms] = await Promise.all([cargarExplosion(sb, id), cargarMembretes(sb)]);
  if (!e) notFound();
  const m = elegirMembrete(ms, empresa, orgName);
  const { proyecto: p, renglones, total } = e;
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  const c = "px-1.5 py-1", n = `${c} text-right whitespace-nowrap`;

  return (<>
    <BarraImprimir volver={`/proyectos/${id}/explosion`} />
    <Hoja m={m} titulo="Explosión de insumos" fecha={hoy} datos={<>
      <div>Obra: {p.nombre}</div>{p.cliente && <div>Cliente: {p.cliente}</div>}{p.ubicacion && <div>Ubicación: {p.ubicacion}</div>}</>}>
      <table className="w-full border-collapse">
        <thead><tr className="text-[10px] uppercase text-slate-600 border-b-2" style={{ borderColor: m.color }}>
          <th className={`text-left ${c}`}>Clave</th><th className={`text-left ${c}`}>Insumo</th><th className={`text-left ${c}`}>Unidad</th>
          <th className={n}>Cantidad</th><th className={n}>Precio</th><th className={n}>Importe</th><th className={n}>%</th></tr></thead>
        {GRUPOS.map(([g, titulo]) => {
          const rs = renglones.filter(r => r.tipo === g);
          return rs.length > 0 && <tbody key={g}>
            <tr className="bg-paper sin-corte"><td colSpan={7} className={`${c} font-bold uppercase`}>{titulo}</td></tr>
            {rs.map(r => <tr key={r.id} className="border-b border-line align-top"><td className={`${c} whitespace-nowrap`}>{r.clave}</td><td className={c}>{r.descripcion}</td><td className={c}>{r.unidad}</td>
              <td className={n}>{cantidadMx(r.cantidad)}</td><td className={n}>{mxn(r.precio)}</td><td className={n}>{mxn(r.importe)}</td><td className={n}>{r.pct.toFixed(1)}%</td></tr>)}
            <tr className="sin-corte"><td colSpan={5} className={`${c} text-right`}>Subtotal {titulo.toLowerCase()}</td>
              <td className={`${n} font-medium border-t-2 border-ink`}>{mxn(rs.reduce((s, r) => s + r.importe, 0))}</td><td /></tr>
          </tbody>;
        })}
      </table>
      <table className="sin-corte w-full max-w-sm ml-auto mt-4"><tbody>
        {cargos(e).map(([t, v]) => <tr key={t}><td className="py-0.5">{t} (% de M.O.)</td><td className="py-0.5 text-right">{mxn(v)}</td></tr>)}
        <tr className="border-t-2 border-ink text-[14px] font-bold"><td className="py-1">Costo directo de la obra</td><td className="py-1 text-right">{mxn(total)}</td></tr>
      </tbody></table>
    </Hoja></>);
}
