"use client";
import { useState, type ReactNode } from "react";
import { Espera } from "./Espera";
import { IconSave } from "./icons";

// Botón para descargar un archivo que arma el servidor: gira mientras se crea y avisa si algo falla
export function Bajar({ href, title, children }: { href: string; title?: string; children: ReactNode }) {
  const [va, setVa] = useState(false), [error, setError] = useState("");
  async function bajar() {
    setVa(true); setError("");
    try {
      const r = await fetch(href), nombre = r.headers.get("content-disposition")?.split("filename*=UTF-8''")[1];
      if (!r.ok || !nombre) return setError(r.redirected ? "Tu sesión se cerró. Vuelve a entrar e inténtalo otra vez." : "No se pudo crear el archivo. Vuelve a intentarlo.");
      const url = URL.createObjectURL(await r.blob()), a = document.createElement("a");
      a.href = url; a.download = decodeURIComponent(nombre); a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000); // da tiempo a que el navegador lo guarde
    } catch { setError("No hubo respuesta del servidor. Revisa tu internet y vuelve a intentar."); } finally { setVa(false); }
  }
  return <><button type="button" className="btn2" title={title} disabled={va} onClick={bajar}><IconSave />{va ? <Espera>Creando Excel…</Espera> : children}</button>
    {error && <span role="alert" className="basis-full text-sm text-red-800">{error}</span>}</>;
}
