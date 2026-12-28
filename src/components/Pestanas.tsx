"use client";
import Link, { Indicador, parteDe, useNavegacion } from "@/components/Navegacion";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Paso } from "@/lib/pasos";
import { IconBack, IconCheck, IconNext } from "./icons";

// La pestaña se marca desde el clic, mientras no se salga de esta parte de la app
function useRuta() {
  const real = usePathname(), va = useNavegacion().hacia?.split(/[?#]/)[0];
  return va && parteDe(va) === parteDe(real) ? va : real;
}
function Pestanas({ de, items }: { de: string; items: { href: string; texto: string; aqui: boolean }[] }) {
  const lista = useRef<HTMLElement>(null), aqui = items.findIndex(i => i.aqui), visto = items.map(i => i.texto).join() + aqui;
  useEffect(() => { const l = lista.current, a = l?.querySelector<HTMLElement>("[aria-current]"); if (l && a) l.scrollLeft = a.offsetLeft - (l.clientWidth - a.offsetWidth) / 2; }, [aqui]);
  return <nav ref={lista} aria-label={de} className="relative flex overflow-x-auto [scrollbar-width:none] border-b border-line">
    {items.map(i => <Link key={i.texto} href={i.href} className="pestana" aria-current={i.aqui ? "page" : undefined}>{i.texto}</Link>)}<Indicador clave={visto} /></nav>;
}
// Las partes de Insumos. El cotizador es una sola pantalla: no lleva pestañas
export function PestanasInsumos({ edita }: { edita: boolean }) {
  const ruta = useRuta();
  if (!edita || ruta.startsWith("/insumos/cotizador")) return null;
  const items = [["/insumos", "Catálogo"], ["/insumos/precios", "Actualizar precios"], ["/insumos/fsr", "Salario real (FSR)"], ["/insumos/maquinaria", "Maquinaria"]];
  return <div className="no-print mb-5"><Pestanas de="Partes de insumos" items={items.map(([href, texto]) => ({ href, texto, aqui: href.split("?")[0] === ruta }))} /></div>;
}

// Nombre sencillo arriba y el técnico abajo, en chico
export const Dos = ({ a, b }: { a: string; b: string }) => <span className="flex flex-col leading-tight"><span>{a}</span><span className="text-xs font-normal text-slate-500">{b}</span></span>;
// Encabezado común de una obra: sus pasos en orden, con lo que ya está hecho y lo que sigue. No sale en las hojas para imprimir.
export function PasosObra({ id, nombre, pasos }: { id: string; nombre: string; pasos: Paso[] }) {
  const real = usePathname(), ruta = useRuta(), base = `/proyectos/${id}`, lista = useRef<HTMLElement>(null);
  const suministros = ruta.startsWith(`${base}/programa/suministros`), explosion = suministros || ruta.startsWith(`${base}/explosion`);
  const n = explosion ? -1 : pasos.findIndex(p => (p.ruta ? ruta.startsWith(base + p.ruta) : ruta === base)), aqui = pasos[n], s = pasos.findIndex(p => p.sigue);
  useEffect(() => { const l = lista.current, a = l?.querySelector<HTMLElement>("[aria-current]"); if (l && a) l.scrollLeft = a.offsetLeft - (l.clientWidth - a.offsetWidth) / 2; }, [ruta]);
  if (real.endsWith("/imprimir")) return null;
  return <div className="no-print mb-5 space-y-2">
    <p className="text-sm text-slate-600"><Link href="/" className="inline-flex items-center gap-1.5 align-bottom hover:underline"><IconBack />Todas las obras</Link>{ruta !== base && <> / <span className="text-ink font-medium">{nombre}</span></>}</p>
    <nav ref={lista} aria-label="Pasos de la obra" className="relative flex overflow-x-auto [scrollbar-width:none] border-b border-line">
      {pasos.map((p, i) => { const dentro = <><span aria-hidden="true" className={`paso ${p.hecho ? "paso-hecho" : p.sigue ? "paso-sigue" : ""}`}>{p.hecho ? <IconCheck /> : i + 1}</span><Dos a={p.facil} b={p.texto} /><span className="sr-only">{p.hecho ? " (listo)" : p.sigue ? " (es lo que sigue)" : ""}</span></>;
        return p.bloqueado ? <span key={p.ruta} className="pestana gap-2 !text-slate-400 cursor-not-allowed" title="Primero agrega un trabajo en «Qué se hace»">{dentro}</span>
          : <Link key={p.ruta} href={base + p.ruta} className="pestana gap-2" title={p.detalle} aria-current={i === n ? "page" : undefined}>{dentro}</Link>; })}
      {!pasos[0].sigue && <Link href={`${base}/explosion`} className="pestana md:ml-auto" title="Consulta todo lo que necesita la obra, cuando quieras" aria-current={explosion ? "page" : undefined}><Dos a="Materiales" b="Explosión" /></Link>}<Indicador clave={ruta + pasos.length} /></nav>
    {aqui && <p className="text-sm"><b className="font-medium">Paso {n + 1} de {pasos.length}.</b> {aqui.detalle}{s >= 0 && s !== n && <> <Link className="underline underline-offset-2 text-navy font-medium whitespace-nowrap" href={base + pasos[s].ruta}>Sigue: {pasos[s].facil}</Link></>}</p>}</div>;
}
// Al terminar una pantalla, a dónde ir. Solo en las de los pasos, no en sus detalles.
export function SiguientePaso({ id, pasos }: { id: string; pasos: Paso[] }) {
  const ruta = usePathname(), base = `/proyectos/${id}`, n = pasos.findIndex(p => ruta === base + p.ruta), antes = pasos[n - 1], despues = pasos[n + 1];
  if (n < 0 || despues?.bloqueado) return null;
  return <nav aria-label="Paso anterior y siguiente" className="no-print mt-8 pt-4 border-t border-line flex items-center justify-between gap-3">
    {antes ? <Link className="btn2" href={base + antes.ruta}><IconBack />{antes.facil}</Link> : <span />}
    {despues ? <Link className={`${pasos[n].sigue ? "btn2" : "btn"} inline-flex items-center gap-1.5`} href={base + despues.ruta}>Siguiente: {despues.facil}<IconNext /></Link> : <Link className="btn2" href="/">Ver todas las obras</Link>}</nav>;
}
