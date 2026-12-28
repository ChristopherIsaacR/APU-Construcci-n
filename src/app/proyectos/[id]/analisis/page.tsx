import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { fechaEntrega } from "@/lib/entrega";
import { cantidadMx, desglosador, leerMatrices } from "@/lib/explosion";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { cargarObras } from "@/lib/obras";
import { UsarAnalisis } from "@/components/UsarAnalisis";
import { IconNext } from "@/components/icons";
import Link, { Enviar } from "@/components/Navegacion";
import { sinGanancia } from "@/lib/ganancia";
import { ponerGanancia } from "@/app/actions";

export default async function AnalisisDeObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, canWrite } = await ctx();
  const [p, m, { obras }, ceros] = await Promise.all([cargarPresupuesto(sb, id), leerMatrices(sb, id), cargarObras(sb), sinGanancia(sb, id)]);
  if (!p || !m) notFound();
  const { unitario } = desglosador(m.matrices), otras = obras.filter(o => !o.entregado && o.id !== id).map(o => ({ id: o.id, nombre: o.nombre }));
  // Una matriz puede estar en varios conceptos: se muestra una vez, con la cantidad de todos
  const por = new Map<string, typeof p.conceptos>();
  for (const c of p.conceptos) por.set(c.apu_id, [...(por.get(c.apu_id) ?? []), c]);
  const lista = [...por].map(([apu, cs]) => ({ ...cs[0], apu, cantidad: cs.reduce((s, c) => s + c.cantidad, 0), veces: cs.length })), falta = lista.find(c => !(c.pu > 0)), listos = lista.filter(c => c.pu > 0).length;
  const sinG = p.entrega ? [] : lista.filter(c => c.pu > 0 && ceros.has(c.apu));
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Cuánto cuesta cada trabajo</h1><p className="text-sm text-slate-600">Presiona uno para ver lo que lleva.</p></div>
      {falta && canWrite && !p.entrega && <Link className="btn inline-flex items-center gap-1.5" href={`/apus/${falta.apu}?obra=${id}`}>Poner precios<IconNext /></Link>}</div>
    {lista.length > 0 && <div className="max-w-md space-y-1 text-sm"><p><b>{listos} de {lista.length}</b> ya {listos === 1 ? "tiene" : "tienen"} precio</p><div className="h-2 rounded-full bg-line overflow-hidden" role="progressbar" aria-label="Trabajos con precio" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={listos}><div className="h-full bg-hard" style={{ width: `${listos / lista.length * 100}%` }} /></div></div>}
    {sinG.length > 0 && <section role="status" className="border-l-4 border-amber-500 bg-amber-50 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-xl"><b>{sinG.length === 1 ? "A 1 trabajo le falta tu ganancia." : `A ${sinG.length} trabajos les falta tu ganancia.`}</b><p className="text-sm">Hoy cobrarías solo lo que cuestan.{canWrite && " Escribe cuánto quieres ganar y se pone en los que no tienen."}</p></div>
      {canWrite && <form action={ponerGanancia} className="flex flex-wrap items-end gap-2"><input type="hidden" name="project_id" value={id} />
        <label className="text-sm font-medium">Tu ganancia<span className="flex items-center gap-1 mt-1"><input name="utilidad_pct" type="number" step="0.001" min="0.001" max="100" required className="inp !w-24 text-right font-normal" placeholder="Ej. 10" />%</span></label><Enviar className="btn">Ponerla</Enviar></form>}</section>}
    {p.entrega && <p className="border-l-4 border-green-700 bg-green-50 p-3 text-sm"><b>Entregado el {fechaEntrega(p.entrega.created_at)}.</b> El precio unitario es el que entregaste. Lo que lleva cada matriz se muestra como está hoy, así que puede ser distinto.</p>}
    {!lista.length ? <p>Esta obra aún no tiene trabajos.</p> : <ul className="bg-white border border-line rounded-md divide-y divide-line">{lista.map(c => { const x = m.matrices.get(c.apu), u = unitario(c.apu); return <li key={c.apu}><details>
      <summary className="p-3 cursor-pointer hover:bg-paper"><div className="inline-grid grid-cols-[1fr_auto] gap-4 w-[calc(100%-1.5rem)] align-top"><div><div className="line-clamp-2" title={c.descripcion}><b>{c.clave}</b> {c.descripcion}</div><div className="text-sm text-slate-600">{cantidadMx(c.cantidad)} {c.unidad}{c.veces > 1 && ` en ${c.veces} partes de la obra`}</div></div>
        <div className="text-right whitespace-nowrap font-medium">{c.pu > 0 ? mxn(c.pu) : <span className="text-amber-900">Sin precio</span>}<div className="text-xs font-normal text-slate-600">por {c.unidad}</div>{sinG.includes(c) && <div className="text-xs text-amber-900">Sin ganancia</div>}</div></div></summary>
      <div className="px-3 pb-4 space-y-3">{!x?.lineas.length ? <p className="text-sm">Todavía no dices qué lleva.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[36rem] text-sm"><thead><tr><th className="th">Clave</th><th className="th">Lo que lleva</th><th className="th">Unidad</th><th className="th text-right">Cantidad</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th></tr></thead>
          <tbody>{x.lineas.map((l, i) => { const s = l.sub ? m.matrices.get(l.sub) : undefined, precio = l.ins?.precio ?? (l.sub ? unitario(l.sub).cd : 0); return <tr key={i} className="align-top"><td className="td whitespace-nowrap">{l.ins?.clave ?? s?.clave}</td><td className="td">{l.ins?.descripcion ?? s?.descripcion}</td><td className="td">{l.ins?.unidad ?? s?.unidad}</td><td className="td text-right">{l.cantidad.toLocaleString("es-MX", { maximumFractionDigits: 4 })}</td><td className="td text-right">{mxn(precio)}</td><td className="td text-right">{mxn(precio * l.cantidad)}</td></tr>; })}
            <tr><td colSpan={5} className="pt-2 pr-3 text-right">Costo directo de hoy{x.herramienta_pct + x.seguridad_pct > 0 && ", con herramienta y equipo de seguridad"}</td><td className="pt-2 pr-3 text-right font-medium">{mxn(u.cd)}</td></tr></tbody></table></div>}
        <div className="flex flex-wrap gap-2"><Link className={c.pu > 0 ? "btn2 text-sm" : "btn text-sm"} href={`/apus/${c.apu}?obra=${id}`}>{c.pu > 0 ? "Ver o cambiar su precio" : "Ponerle precio"}</Link>{canWrite && <UsarAnalisis apu={c.apu} clave={c.clave} unidad={c.unidad} obras={otras} />}</div></div></details></li>; })}</ul>}
  </div>;
}
