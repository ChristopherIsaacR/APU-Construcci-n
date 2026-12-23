import type { ReactNode } from "react";
import type { Membrete } from "@/lib/membretes";

// Hoja carta membretada: logo y datos arriba, recuadro con el título, contenido y pie en todas las páginas.
// La tabla exterior solo reserva el espacio de arriba y del pie en cada página impresa (el navegador repite thead y tfoot).
export function Hoja({ m, titulo, datos, fecha, horizontal, children }: { horizontal?: boolean; m: Membrete; titulo: string; datos: ReactNode; fecha: string; children: ReactNode }) {
  return (<article className={`hoja relative bg-white border border-line ${horizontal ? "max-w-[279mm]" : "max-w-[216mm]"} mx-auto text-[12px] leading-snug`}>
    {/* Sin margen de página: el navegador no agrega la dirección web ni la hora; los márgenes los pone la hoja */}
    <style>{`@page{size:letter${horizontal ? " landscape" : ""};margin:0}`}</style>
    <table className="hoja-marco w-full"><thead><tr><td className="h-[10mm]" /></tr></thead>
      <tbody><tr><td className="px-[14mm]">
        <div className="flex items-center justify-between gap-6 pb-3 border-b-4" style={{ borderColor: m.color }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.logo} alt={m.corto} className="h-[15mm] w-auto max-w-[60mm] object-contain object-left" />
          <div className="text-right"><div className="font-bold text-[13px] uppercase">{m.nombre}</div>
            <div className="text-[10px] text-slate-700 whitespace-pre-line">{m.encabezado}</div></div>
        </div>
        <div className="mt-3 mb-5 grid grid-cols-[1fr_auto] border border-line border-b-4" style={{ borderBottomColor: m.color }}>
          <div className="p-2"><h1 className="text-[18px] font-bold leading-tight" style={{ color: m.color }}>{titulo}</h1><div className="text-slate-700">{datos}</div></div>
          <div className="p-3 border-l border-line flex items-center">Fecha: {fecha}</div>
        </div>
        {children}
      </td></tr></tbody>
      <tfoot><tr><td className="h-[24mm]" /></tr></tfoot></table>
    {m.pie && <div className="hoja-pie absolute bottom-[6mm] inset-x-[14mm] border-t-2 pt-1 text-center text-[9px] text-slate-700 whitespace-pre-line" style={{ borderColor: m.color }}>{m.pie}</div>}
  </article>);
}
// Espacios para firmar. `detalle` va debajo de la línea (nombre, cargo…). `apiladas`: una sobre otra, para ponerlas junto a los totales
export function Firmas({ firmas, apiladas }: { firmas: { titulo: string; detalle: ReactNode }[]; apiladas?: boolean }) {
  return (<div className={`sin-corte grid text-center ${apiladas ? "pt-12 gap-14" : "con-anterior pt-16 grid-cols-2 gap-16"}`}>
    {firmas.map(f => <div key={f.titulo} className="border-t border-ink pt-1"><b>{f.titulo}</b><div className="text-slate-600">{f.detalle}</div></div>)}</div>);
}
