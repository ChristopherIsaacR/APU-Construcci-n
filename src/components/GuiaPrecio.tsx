import Link from "./Navegacion";
import { IconBack, IconCheck, IconNext } from "./icons";
import type { Concepto } from "@/lib/presupuesto";

// Cuando se llega desde una obra: en qué trabajo va y cuál sigue sin precio
export function guiaDe(conceptos: Concepto[], apu: string) {
  const unicos = [...new Map(conceptos.map(c => [c.apu_id, c])).values()], n = unicos.findIndex(c => c.apu_id === apu);
  if (n < 0) return null;
  return { n: n + 1, total: unicos.length, listos: unicos.filter(c => c.pu > 0).length, este: unicos[n], sigue: [...unicos.slice(n + 1), ...unicos.slice(0, n)].find(c => !(c.pu > 0)) ?? null };
}
type Guia = NonNullable<ReturnType<typeof guiaDe>> & { obra: string; nombre: string };
export const GuiaArriba = ({ g }: { g: Guia }) => <div className="bg-white border border-line rounded-md p-3 space-y-2">
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"><Link href={`/proyectos/${g.obra}/analisis`} className="inline-flex items-center gap-1.5 hover:underline"><IconBack />Volver a {g.nombre}</Link>
    <span><b>{g.listos} de {g.total}</b> {g.total === 1 ? "trabajo ya tiene" : "trabajos ya tienen"} precio</span></div>
  <div className="h-2 rounded-full bg-line overflow-hidden" role="progressbar" aria-label="Trabajos con precio" aria-valuemin={0} aria-valuemax={g.total} aria-valuenow={g.listos}><div className="h-full bg-hard" style={{ width: `${g.listos / g.total * 100}%` }} /></div></div>;
export const GuiaAbajo = ({ g, vacio, sinGanancia }: { g: Guia; vacio: boolean; sinGanancia: boolean }) => { const listo = g.este.pu > 0 && !sinGanancia;
  return <div className={`border-l-4 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 ${listo ? "border-green-700 bg-green-50" : "border-amber-500 bg-amber-50"}`}>
    <p>{sinGanancia && g.este.pu > 0 ? <><b>Ya tiene precio, pero falta tu ganancia.</b> Escríbela arriba, en «Gastos y ganancia», y guarda.</> : !listo ? <><b>Este trabajo todavía no tiene precio.</b> {vacio ? "Agrega arriba un material o un trabajador y el precio sale solo." : <>Lo que agregaste cuesta $0. Ponle precio en <Link href="/insumos" className="underline">Insumos</Link>.</>}</> : g.sigue ? <><b>¡Listo, este ya tiene precio!</b> {g.total - g.listos === 1 ? "Falta 1." : `Faltan ${g.total - g.listos}.`}</> : <span className="flex items-center gap-2"><IconCheck className="text-green-700" /><b>¡Todos los trabajos ya tienen precio!</b></span>}</p>
    {g.sigue ? <Link href={`/apus/${g.sigue.apu_id}?obra=${g.obra}`} className={`${listo ? "btn" : "btn2"} inline-flex items-center gap-1.5`} title={g.sigue.descripcion.slice(0, 200)}>{listo ? "Ponerle precio al siguiente" : "Saltar al siguiente"}<IconNext /></Link>
      : g.este.pu > 0 && <Link href={`/proyectos/${g.obra}/analisis`} className={`${listo ? "btn" : "btn2"} inline-flex items-center gap-1.5`}>Volver a la obra<IconNext /></Link>}</div>; };
