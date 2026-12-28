"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { parteDe, useNavegacion } from "./Navegacion";

// Un «hueso» es una barra gris del tamaño de lo que va a aparecer. Se le da ancho y alto con clases de Tailwind.
const Hueso = ({ c }: { c: string }) => <div className={`hueso ${c}`} />;
const Caja = ({ children, c = "" }: { children: ReactNode; c?: string }) => <div className={`bg-white border border-line rounded-md p-4 ${c}`}>{children}</div>;
const Titulo = ({ botones = 1 }: { botones?: number }) => <div className="flex items-center justify-between gap-3"><div className="space-y-2"><Hueso c="h-7 w-64" /><Hueso c="h-4 w-40" /></div>
  <div className="flex gap-2">{Array.from({ length: botones }, (_, i) => <Hueso key={i} c="h-9 w-36" />)}</div></div>;
const ANCHOS = ["w-3/4", "w-1/2", "w-2/3", "w-5/6", "w-3/5"];
const Tabla = ({ filas = 8 }: { filas?: number }) => <Caja c="!py-1">{Array.from({ length: filas + 1 }, (_, i) => <div key={i} className={`flex items-center gap-6 py-3 ${i ? "border-t border-line" : ""}`}>
  <Hueso c="h-4 w-20 shrink-0" /><div className="flex-1"><Hueso c={`h-4 ${i ? ANCHOS[i % 5] : "w-24"}`} /></div><Hueso c="h-4 w-16 shrink-0 hidden sm:block" /><Hueso c="h-4 w-20 shrink-0" /></div>)}</Caja>;
const Campos = () => <Caja><div className="grid sm:grid-cols-3 gap-4">{[0, 1, 2].map(i => <div key={i} className="space-y-2"><Hueso c="h-4 w-24" /><Hueso c="h-9 w-full" /></div>)}</div></Caja>;

// La forma según la pantalla a la que va
function Forma({ ruta }: { ruta: string }) {
  if (ruta === "/") return <><Titulo botones={2} /><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[0, 1, 2, 3].map(i => <Caja key={i} c="space-y-2 !p-3"><Hueso c="h-5 w-24" /><Hueso c="h-4 w-full" /></Caja>)}</div><Tabla filas={4} /></>;
  if (/^\/(apus|insumos)$/.test(ruta)) return <><Titulo /><Hueso c="h-9 w-80 max-w-full" /><Tabla filas={10} /></>;
  if (/^\/proyectos\/[^/]+$/.test(ruta) && ruta !== "/proyectos/importar") return <><Titulo botones={2} /><Caja><div className="grid grid-cols-2 gap-10">{[0, 1].map(i => <div key={i} className="space-y-3"><Hueso c="h-5 w-40" /><Hueso c="h-4 w-full" /><Hueso c="h-4 w-2/3" /></div>)}</div></Caja><Tabla /></>;
  return <><Titulo botones={/^\/apus\//.test(ruta) ? 2 : 0} /><Campos /><Tabla filas={6} /></>;
}

// Envuelve el contenido y, si la pantalla nueva tarda, muestra su esqueleto. El contenido solo se oculta: si algo falla, sigue ahí.
// Va en dos lugares: en toda la app, y dentro de una obra o de Insumos, donde las pestañas se quedan a la vista.
export function Contenido({ dentro, children }: { dentro?: boolean; children: ReactNode }) {
  const real = usePathname(), { hacia } = useNavegacion(), [tarda, setTarda] = useState(false);
  const ruta = hacia?.split(/[?#]/)[0], misma = !!ruta && !!parteDe(ruta) && parteDe(ruta) === parteDe(real);
  const toca = !!ruta && ruta !== real && misma === !!dentro;
  useEffect(() => { if (!toca) return; const t = setTimeout(() => setTarda(true), 120); return () => { clearTimeout(t); setTarda(false); }; }, [toca]); // lo que ya está listo entra sin parpadeo
  const ver = toca && tarda;
  return <>{ver && <div className="esqueleto space-y-5" aria-hidden="true">{!dentro && parteDe(ruta!) && <div className="flex gap-6 border-b border-line pb-3">{[0, 1, 2, 3].map(i => <Hueso key={i} c="h-5 w-24" />)}</div>}<Forma ruta={ruta!} /></div>}
    <div className={ver ? "hidden" : "contents pantalla"}>{children}</div></>;
}
