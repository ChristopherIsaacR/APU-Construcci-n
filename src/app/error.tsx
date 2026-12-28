"use client";
import { useEffect } from "react";
import Link from "@/components/Navegacion";
import { IconAlert } from "@/components/icons";

// Pantalla para cualquier error no previsto en una página: explica qué pasó y qué hacer, en lugar de la pantalla técnica
export default function ErrorPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const sinConexion = /fetch|network|failed to fetch|load failed/i.test(error.message);
  return (<section role="alert" className="bg-white border-l-4 border-red-700 p-4 space-y-3 max-w-2xl">
    <h1 className="font-bold text-lg flex items-center gap-2 text-red-800"><IconAlert />
      {sinConexion ? "No se pudo conectar con el servidor." : "Algo salió mal al mostrar esta página."}</h1>
    <p className="text-sm text-slate-700">{sinConexion
      ? "Revisa tu conexión a internet y vuelve a intentar."
      : "Tus datos guardados no se perdieron. Vuelve a intentar; si se repite, avisa al desarrollador e incluye el código de abajo."}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn" onClick={reset}>Volver a intentar</button>
      <Link href="/" className="btn2">Ir al inicio</Link>
    </div>
    {error.digest && <p className="text-xs text-slate-500">Código del error: {error.digest}</p>}
  </section>);
}
