import Link from "next/link";
import { mxn } from "@/lib/fmt";
import type { Membrete } from "@/lib/membretes";
import { estadoDe, ESTADOS, type Obra } from "@/lib/obras";
import { ElegirEmpresa } from "./ElegirEmpresa";

const COLOR = { captura: "bg-slate-100 text-slate-800", entregada: "bg-green-100 text-green-900", obra: "bg-amber-100 text-amber-900", terminada: "bg-ink text-white" };
export function TarjetaObra({ o, sencilla, edita, membretes }: { o: Obra; sencilla: boolean; edita: boolean; membretes: Membrete[] }) {
  const base = `/proyectos/${o.id}`, e = estadoDe(o), avance = o.subtotal ? o.ejecutado / o.subtotal * 100 : 0;
  const dato = (t: string, v: string, nota?: string) => <div><dt className="text-xs text-slate-600">{t}</dt><dd className="font-medium">{v}{nota && <span className="block text-xs font-normal text-slate-600">{nota}</span>}</dd></div>;
  const va = (ruta: string, t: string) => <Link className="underline" href={`${base}${ruta}`}>{t}</Link>;
  return <li className="bg-white border border-line p-4 space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-bold text-lg leading-tight"><Link className="hover:underline" href={base}>{o.nombre}</Link>{!sencilla && <span className={`ml-2 align-middle rounded-sm text-xs font-medium px-1.5 py-0.5 whitespace-nowrap ${COLOR[e]}`}>{ESTADOS[e]}</span>}</h2>
        <p className="text-sm text-slate-600">{[o.cliente, o.ubicacion, o.fecha && new Date(`${o.fecha}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</p></div>
      {!sencilla && <div className="sm:text-right"><div className="font-bold text-lg">{mxn(o.total)}</div><div className="text-xs text-slate-600">{o.conceptos === 1 ? "1 concepto" : `${o.conceptos} conceptos`}, con IVA</div></div>}</div>
    {o.sin_precio > 0 && <p className="text-sm text-amber-900">{o.sin_precio === 1 ? "Falta el precio de 1 concepto" : `Falta el precio de ${o.sin_precio} conceptos`}, así que el total está incompleto.</p>}
    {o.estimaciones > 0 && <><div className="h-2 bg-paper border border-line" role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, avance))}><div className="h-full bg-hard" style={{ width: `${Math.min(100, avance)}%` }} /></div>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">{dato("Avance", `${avance.toFixed(1)} %`)}{dato("Ya te pagaron", mxn(o.cobrado))}{dato("Por cobrar", mxn(o.estimado - o.cobrado))}{dato("Falta por hacer", mxn(Math.max(0, o.subtotal - o.ejecutado)), "sin IVA")}</dl></>}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">{va("", "Presupuesto")}{(o.conceptos > 0 || sencilla) && <>{va("/analisis", "Análisis")}{va("/explosion", "Explosión")}{va("/programa", o.programa || sencilla || !edita ? "Programa" : "Hacer programa")}{va("/estimaciones", "Estimaciones")}<ElegirEmpresa href={`${base}/imprimir`} texto="PDF" membretes={membretes} /></>}</div>
  </li>;
}
