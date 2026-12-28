"use client";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ayudaDe, PALABRAS, type Palabra } from "@/lib/ayuda";
import { IconHelp } from "./icons";

const Lista = ({ de }: { de: Palabra[] }) => <dl className="space-y-2 text-sm">{de.map(p => <div key={p}><dt className="font-bold">{p}</dt><dd className="text-slate-700">{PALABRAS[p]}</dd></div>)}</dl>;
// Botón de ayuda del menú: explica la pantalla que está abierta. Los textos viven en src/lib/ayuda.ts
export function Ayuda() {
  const dlg = useRef<HTMLDialogElement>(null), a = ayudaDe(usePathname()), otras = (Object.keys(PALABRAS) as Palabra[]).filter(p => !a.palabras.includes(p));
  return <><button type="button" className="btn2 salir" onClick={() => { dlg.current?.showModal(); dlg.current?.focus(); }}><IconHelp />Ayuda</button>
    <dialog ref={dlg} tabIndex={-1} className="dlg outline-none w-[min(92vw,34rem)] text-left text-ink" aria-label="Ayuda" onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}><div className="p-5 space-y-4">
      <div><h2 className="font-bold text-xl text-navy">{a.titulo}</h2><p>{a.que}</p></div>
      <ol className="space-y-2">{a.pasos.map((p, i) => <li key={p} className="flex gap-3"><span aria-hidden="true" className="paso paso-hecho">{i + 1}</span><span>{p}</span></li>)}</ol>
      <section className="border-t border-line pt-3 space-y-2"><h3 className="font-bold text-navy">Qué significa cada palabra</h3><Lista de={a.palabras} />
        <details className="text-sm"><summary className="cursor-pointer underline">Ver más palabras</summary><div className="mt-2"><Lista de={otras} /></div></details></section>
      <div className="flex justify-end"><button type="button" className="btn" onClick={() => dlg.current?.close()}>Entendido</button></div></div></dialog></>;
}
