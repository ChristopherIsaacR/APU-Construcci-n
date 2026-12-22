"use client";
import { useRef } from "react";
import type { Membrete } from "@/lib/membretes";
import { IconPrint } from "./icons";
// Botón de PDF: si hay varias hojas membretadas, pregunta en cuál antes de abrir la versión para imprimir
export function ElegirEmpresa({ href, texto, membretes, principal }: { href: string; texto: string; membretes: Pick<Membrete, "clave" | "corto" | "logo">[]; principal?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const clase = principal ? "btn inline-flex items-center gap-1.5" : "btn2";
  if (membretes.length < 2) return <a href={href} target="_blank" className={clase}><IconPrint />{texto}</a>;
  return (<>
    <button type="button" className={clase} onClick={() => dlg.current?.showModal()}><IconPrint />{texto}</button>
    <dialog ref={dlg} className="dlg w-[min(92vw,26rem)]" aria-labelledby="elegir-empresa" onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}>
      <div className="p-5 space-y-3 text-center">
        <h2 id="elegir-empresa" className="font-bold text-lg">¿En hoja de qué empresa?</h2>
        {membretes.map(m => <a key={m.clave} href={`${href}?empresa=${m.clave}`} target="_blank" onClick={() => dlg.current?.close()}
          className="flex justify-center items-center border border-line rounded-md p-3 hover:border-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-hard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.logo} alt={m.corto} className="h-11 w-auto max-w-full object-contain" /></a>)}
        <button type="button" className="px-3 py-1.5 text-slate-600 hover:underline" onClick={() => dlg.current?.close()}>Cancelar</button>
      </div>
    </dialog></>);
}
