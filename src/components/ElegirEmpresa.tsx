"use client";
import { Espera } from "./Espera";
import { useRef, useState } from "react";
import type { Membrete } from "@/lib/membretes";
import { IconPrint, IconSave } from "./icons";
type Hoja = Pick<Membrete, "clave" | "corto" | "logo">;
// Botón de PDF: pregunta en hoja de qué empresa y si se guarda como archivo o se imprime
export function ElegirEmpresa({ href, texto, membretes, principal }: { href: string; texto: string; membretes: Hoja[]; principal?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [creando, setCreando] = useState<string | null>(null), [error, setError] = useState<{ error: string; ayuda?: string } | null>(null);
  const varias = membretes.length > 1, hojas: (Hoja | null)[] = membretes.length ? membretes : [null];

  async function guardar(empresa?: string) {
    setCreando(empresa ?? ""); setError(null);
    try {
      const r = await fetch("/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ruta: href, empresa }) });
      if (r.redirected) { setError({ error: "Tu sesión venció.", ayuda: "Recarga la página para iniciar sesión de nuevo." }); return; }
      if (!r.ok || !r.headers.get("content-type")?.includes("pdf")) {
        const x = await r.json().catch(() => null);
        setError(x?.error ? x : { error: "No se pudo crear el PDF.", ayuda: "Vuelve a intentarlo. Si sigue igual, usa Imprimir y elige «Guardar como PDF»." }); return;
      }
      const nombre = decodeURIComponent(r.headers.get("content-disposition")?.split("filename*=UTF-8''")[1] ?? "documento.pdf");
      const url = URL.createObjectURL(await r.blob()), a = document.createElement("a");
      a.href = url; a.download = nombre; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000); // da tiempo a que el navegador lo guarde
      dlg.current?.close();
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y vuelve a intentar." }); } finally { setCreando(null); }
  }

  return (<>
    <button type="button" className={principal ? "btn inline-flex items-center gap-1.5" : "btn2"} onClick={() => { setError(null); dlg.current?.showModal(); }}><IconSave />{texto}</button>
    <dialog ref={dlg} className="dlg w-[min(92vw,26rem)]" aria-label={texto} onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}>
      <div className="p-5 space-y-3 text-center">
        <h2 className="font-bold text-lg">{varias ? "¿En hoja de qué empresa?" : "¿Guardar o imprimir?"}</h2>
        {hojas.map(m => { const k = m?.clave ?? ""; return <div key={k} role="group" aria-label={m?.corto} className="border border-line rounded-md p-3 space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m && <img src={m.logo} alt={m.corto} className="h-11 w-auto max-w-full object-contain mx-auto" />}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn inline-flex items-center gap-1.5" disabled={creando !== null} onClick={() => guardar(m?.clave)}><IconSave />{creando === k ? <Espera>Creando PDF…</Espera> : "Guardar PDF"}</button>
            <a className="btn2" href={m ? `${href}?empresa=${encodeURIComponent(m.clave)}` : href} target="_blank" onClick={() => dlg.current?.close()}><IconPrint />Imprimir</a></div></div>; })}
        {creando !== null && <p role="status" className="text-sm text-slate-600">Tarda unos segundos. No cierres la página.</p>}
        {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm text-left"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
        <button type="button" className="px-3 py-1.5 text-slate-600 hover:underline" onClick={() => dlg.current?.close()}>Cerrar</button>
      </div>
    </dialog></>);
}
