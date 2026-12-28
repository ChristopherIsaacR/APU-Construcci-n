"use client";
import { Espera } from "./Espera";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useNavegacion } from "./Navegacion";
import { IconCheck, IconPlus } from "./icons";

export type Guardado = { error?: string; ir?: string };
// Botón que abre una ventana con un formulario. Si algo falla, avisa ahí mismo y conserva lo escrito.
export function Ventana({ titulo, guardar, otro, accion, children }: { titulo: string; guardar: string; otro?: boolean; accion: (f: FormData) => Promise<Guardado>; children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null), r = useRouter(), { ir } = useNavegacion();
  const [ocupado, setOcupado] = useState<"" | "otro" | "si">(""), [error, setError] = useState(""), [listo, setListo] = useState(false);
  const limpia = () => { setError(""); setListo(false); };
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, sigue = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "otro";
    setOcupado(sigue ? "otro" : "si"); limpia();
    try {
      const x = await accion(new FormData(form));
      if (x.ir && !sigue) { (ir ?? r.push)(x.ir); return; } // sigue ocupado hasta que abre la otra pantalla
      if (x.error) setError(x.error);
      else { form.reset(); if (sigue) { setListo(true); form.querySelector<HTMLElement>("input:not([type=hidden]),textarea")?.focus(); } else dlg.current?.close(); }
    } catch { setError("No hubo respuesta del servidor. Revisa tu internet y vuelve a intentar."); }
    setOcupado("");
  }
  return <><button type="button" className="btn inline-flex items-center gap-1.5" onClick={() => { limpia(); dlg.current?.showModal(); }}><IconPlus />{titulo}</button>
    <dialog ref={dlg} className="dlg w-[min(92vw,32rem)] text-left text-ink" aria-label={titulo}><form onSubmit={enviar} autoComplete="off" className="p-5 space-y-4"><h2 className="font-bold text-lg">{titulo}</h2>
      {children}
      {error && <p role="alert" className="border-l-4 border-red-700 bg-red-50 p-2 text-sm text-red-800">{error}</p>}
      {listo && <p role="status" className="flex items-center gap-1.5 text-sm text-green-800"><IconCheck />Guardado. Puedes agregar otro.</p>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()}>{listo ? "Cerrar" : "Cancelar"}</button>
        {otro && <button className="btn2" value="otro" disabled={!!ocupado}>{ocupado === "otro" ? <Espera>Guardando…</Espera> : "Guardar y agregar otro"}</button>}<button className="btn" disabled={!!ocupado}>{ocupado === "si" ? <Espera>Guardando…</Espera> : guardar}</button></div></form></dialog></>;
}
