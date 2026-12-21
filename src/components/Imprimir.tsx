"use client";
import { useEffect } from "react";
import { IconPrint } from "./icons";
// Barra de la versión para imprimir (no sale en el PDF). Abre el cuadro de impresión solo, cuando el logo ya cargó.
export function BarraImprimir({ volver }: { volver: string }) {
  useEffect(() => {
    let hecho = false;
    const abrir = () => { if (!hecho) { hecho = true; setTimeout(() => window.print(), 300); } };
    const imgs = [...document.images].filter(i => !i.complete);
    if (!imgs.length) abrir(); else imgs.forEach(i => { i.addEventListener("load", abrir, { once: true }); i.addEventListener("error", abrir, { once: true }); });
  }, []);
  return (<div className="no-print bg-white border border-line p-3 mb-4 flex flex-wrap items-center justify-between gap-2 max-w-[216mm] mx-auto">
    <p className="text-sm">Para guardarlo, en <b>Destino</b> elige <b>«Guardar como PDF»</b>.</p>
    <div className="flex gap-2">
      <a href={volver} className="btn2">Volver</a>
      <button type="button" className="btn inline-flex items-center gap-1.5" onClick={() => window.print()}><IconPrint />Imprimir / Guardar PDF</button></div>
  </div>);
}
// Membrete con el logo de la empresa
export function Membrete({ empresa, titulo, derecha }: { empresa?: string; titulo: string; derecha?: React.ReactNode }) {
  return (<div className="flex items-start justify-between gap-4 border-b-4 border-hard pb-3 mb-4">
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-rocal-naranja.png" alt={empresa ?? "Rocal"} className="h-14 w-auto" />
      {empresa && <span className="text-xs text-slate-600 max-w-48">{empresa}</span>}
    </div>
    <div className="text-right"><div className="text-xl font-bold tracking-wide uppercase">{titulo}</div><div className="text-sm">{derecha}</div></div>
  </div>);
}
