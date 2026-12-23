import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { fechaEntrega } from "@/lib/entrega";
import { cantidadMx, desglosador, leerMatrices } from "@/lib/explosion";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { cargarObras } from "@/lib/obras";
import { UsarAnalisis } from "@/components/UsarAnalisis";

export default async function AnalisisDeObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const [p, m, { obras }] = await Promise.all([cargarPresupuesto(sb, id), leerMatrices(sb, id), cargarObras(sb)]);
  if (!p || !m) notFound();
  const { unitario } = desglosador(m.matrices), otras = obras.filter(o => !o.entregado && o.id !== id).map(o => ({ id: o.id, nombre: o.nombre }));
  // Una matriz puede estar en varios conceptos: se muestra una vez, con la cantidad de todos
  const por = new Map<string, typeof p.conceptos>();
  for (const c of p.conceptos) por.set(c.apu_id, [...(por.get(c.apu_id) ?? []), c]);
  const lista = [...por].map(([apu, cs]) => ({ ...cs[0], apu, cantidad: cs.reduce((s, c) => s + c.cantidad, 0), veces: cs.length }));
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Análisis de la obra</h1><p className="font-medium">{p.proyecto.nombre}</p><p className="text-sm text-slate-600">{lista.length === 1 ? "1 matriz" : `${lista.length} matrices`}. Presiona una para ver lo que lleva.</p></div>
      <Link href={`/proyectos/${id}`} className="btn2">Volver al presupuesto</Link></div>
    {p.entrega && <p className="border-l-4 border-green-700 bg-green-50 p-3 text-sm"><b>Entregado el {fechaEntrega(p.entrega.created_at)}.</b> El precio unitario es el que entregaste. Lo que lleva cada matriz se muestra como está hoy, así que puede ser distinto.</p>}
    {!lista.length ? <p>Esta obra aún no tiene conceptos.</p> : <ul className="bg-white border border-line divide-y divide-line">{lista.map(c => { const x = m.matrices.get(c.apu), u = unitario(c.apu); return <li key={c.apu}><details>
      <summary className="p-3 cursor-pointer hover:bg-paper"><div className="inline-grid grid-cols-[1fr_auto] gap-4 w-[calc(100%-1.5rem)] align-top"><div><div className="line-clamp-2" title={c.descripcion}><b>{c.clave}</b> {c.descripcion}</div><div className="text-sm text-slate-600">{cantidadMx(c.cantidad)} {c.unidad}{c.veces > 1 && ` en ${c.veces} conceptos`}</div></div>
        <div className="text-right whitespace-nowrap font-medium">{c.pu > 0 ? mxn(c.pu) : <span className="text-amber-900">Sin precio</span>}<div className="text-xs font-normal text-slate-600">por {c.unidad}</div></div></div></summary>
      <div className="px-3 pb-4 space-y-3">{!x?.lineas.length ? <p className="text-sm">Esta matriz está vacía.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[36rem] text-sm"><thead><tr><th className="th">Clave</th><th className="th">Lo que lleva</th><th className="th">Unidad</th><th className="th text-right">Cantidad</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th></tr></thead>
          <tbody>{x.lineas.map((l, i) => { const s = l.sub ? m.matrices.get(l.sub) : undefined, precio = l.ins?.precio ?? (l.sub ? unitario(l.sub).cd : 0); return <tr key={i} className="align-top"><td className="td whitespace-nowrap">{l.ins?.clave ?? s?.clave}</td><td className="td">{l.ins?.descripcion ?? s?.descripcion}</td><td className="td">{l.ins?.unidad ?? s?.unidad}</td><td className="td text-right">{l.cantidad.toLocaleString("es-MX", { maximumFractionDigits: 4 })}</td><td className="td text-right">{mxn(precio)}</td><td className="td text-right">{mxn(precio * l.cantidad)}</td></tr>; })}
            <tr><td colSpan={5} className="pt-2 pr-3 text-right">Costo directo de hoy{x.herramienta_pct + x.seguridad_pct > 0 && ", con herramienta y equipo de seguridad"}</td><td className="pt-2 pr-3 text-right font-medium">{mxn(u.cd)}</td></tr></tbody></table></div>}
        <div className="flex flex-wrap gap-2"><Link className="btn2 text-sm" href={`/apus/${c.apu}`}>Abrir la matriz</Link>{canWrite && <UsarAnalisis apu={c.apu} clave={c.clave} unidad={c.unidad} obras={otras} />}</div></div></details></li>; })}</ul>}
  </div>;
}
