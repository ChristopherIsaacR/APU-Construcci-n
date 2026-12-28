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
  return (<div className="no-print bg-white border border-line rounded-md p-3 mb-4 flex flex-wrap items-center justify-between gap-2 max-w-[216mm] mx-auto">
    <p className="text-sm">Para guardarlo, en <b>Destino</b> elige <b>«Guardar como PDF»</b>.</p>
    <div className="flex gap-2">
      <a href={volver} className="btn2">Volver</a>
      <button type="button" className="btn inline-flex items-center gap-1.5" onClick={() => window.print()}><IconPrint />Imprimir / Guardar PDF</button></div>
  </div>);
}
