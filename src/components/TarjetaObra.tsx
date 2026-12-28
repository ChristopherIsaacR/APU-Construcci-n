import Link from "@/components/Navegacion";
import { mxn } from "@/lib/fmt";
import { estadoDe, ESTADOS, type Obra } from "@/lib/obras";

const COLOR = { captura: "bg-slate-100 text-slate-800", entregada: "bg-green-100 text-green-900", obra: "bg-orange-100 text-orange-900", terminada: "bg-navy text-white" };
export const COLUMNAS = "md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_9rem_8rem_9rem] md:gap-4 md:items-center";
// Un renglón de la lista de obras; todo el renglón abre la obra. En el celular se acomoda como tarjeta.
export function TarjetaObra({ o, sencilla }: { o: Obra; sencilla: boolean }) {
  const e = estadoDe(o), avance = o.subtotal ? Math.min(100, o.ejecutado / o.subtotal * 100) : 0, cobrar = o.estimado - o.cobrado;
  const en = (t: string) => <span className="md:hidden text-slate-600">{t} </span>;
  return <li className={`relative p-4 hover:bg-paper text-sm space-y-2 md:space-y-0 ${COLUMNAS}`}>
    <div className="min-w-0"><h2 className="font-bold text-base leading-tight"><Link href={`/proyectos/${o.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-hard">{o.nombre}</Link></h2>
      <p className="text-slate-600">{[o.cliente, o.ubicacion, o.fecha && new Date(`${o.fecha}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</p>
      {o.sin_precio > 0 && <p className="text-amber-900">{o.sin_precio === 1 ? "Falta ponerle precio a 1 trabajo" : `Falta ponerle precio a ${o.sin_precio} trabajos`}</p>}</div>
    {!sencilla && <><div><span className={`rounded-md text-xs font-medium px-2 py-1 whitespace-nowrap ${COLOR[e]}`}>{ESTADOS[e]}</span></div>
      <div className={o.estimaciones ? "" : "hidden md:block"}>{o.estimaciones > 0 ? <><div className="h-1.5 rounded-full bg-line overflow-hidden" role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance)}><div className="h-full bg-hard" style={{ width: `${avance}%` }} /></div><span className="text-slate-600">{avance.toFixed(1)} %</span></> : <span className="text-slate-600">Sin empezar</span>}</div>
      <div className={`md:text-right tabular-nums ${cobrar > 0 ? "" : "hidden md:block text-slate-600"}`}>{en("Por cobrar")}{cobrar > 0 ? mxn(cobrar) : "—"}</div>
      <div className="md:text-right tabular-nums">{o.conceptos ? <>{en("Total")}<span className="font-bold text-base">{mxn(o.total)}</span><span className="text-slate-600 block">{o.conceptos === 1 ? "1 trabajo" : `${o.conceptos} trabajos`}</span></> : <span className="text-slate-600">Sin trabajos</span>}</div></>}
  </li>;
}
