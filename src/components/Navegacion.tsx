"use client";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

// Respuesta inmediata al presionar: a dónde va la persona se sabe desde el clic, aunque la pantalla nueva tarde en llegar.
const Ctx = createContext<{ hacia: string | null; ir: ((ruta: string) => void) | null }>({ hacia: null, ir: null });
export const useNavegacion = () => useContext(Ctx);
// Pantallas que comparten pestañas: las de una obra, las de Insumos y las del Cotizador
export const parteDe = (ruta: string) => /^\/(proyectos\/(?!importar)[^/]+|insumos(\/(?=cotizador))?)/.exec(ruta)?.[0];

export function Navegacion({ children }: { children: ReactNode }) {
  const r = useRouter(), [va, empezar] = useTransition(), [ruta, setRuta] = useState<string | null>(null), ultima = useRef<string | null>(null);
  const hacia = va ? ruta : null;
  useLayoutEffect(() => { if (!va) ultima.current = null; }, [va]);
  const ir = useCallback((a: string) => {
    if (ultima.current === a) return; // varios clics al mismo lugar cuentan como uno
    ultima.current = a; setRuta(a); empezar(() => r.push(a));
  }, [r]);
  return <Ctx.Provider value={{ hacia, ir }}>{children}
    {va && <div role="status" className="aviso-carga no-print"><span className="giro" aria-hidden="true" />Cargando…</div>}</Ctx.Provider>;
}

export function BarraCarga() {
  const { hacia } = useNavegacion();
  return <div aria-hidden="true" className="barra-carga" data-va={hacia ? "" : undefined} />;
}

// El enlace de toda la app: igual que el de Next, pero marca en qué se hizo clic
export default function Enlace({ href, ...p }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  const { hacia, ir } = useNavegacion();
  return <NextLink href={href} {...p} data-va={hacia === href ? "" : undefined} onNavigate={ir ? e => { e.preventDefault(); ir(href); } : undefined} />;
}

// Formulario de búsqueda: cambia la dirección sin recargar toda la página
export function Buscador({ ruta, children, ...p }: Omit<ComponentProps<"form">, "action"> & { ruta: string }) {
  const r = useRouter(), { ir } = useNavegacion();
  return <form action={ruta} role="search" {...p} onSubmit={e => {
    e.preventDefault(); const q = new URLSearchParams();
    new FormData(e.currentTarget).forEach((v, k) => { if (typeof v === "string" && v.trim()) q.set(k, v.trim()); });
    (ir ?? r.push)(q.size ? `${ruta}?${q}` : ruta);
  }}>{children}</form>;
}

// Botón de guardar de un formulario: gira mientras se guarda y no deja mandar dos veces
export function Enviar({ disabled, ...p }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button type="submit" {...p} disabled={disabled || pending} aria-busy={pending || undefined} />;
}

// Línea naranja que se desliza hasta la opción actual. `clave` cambia cuando cambia la opción.
export function Indicador({ clave }: { clave: string }) {
  const yo = useRef<HTMLSpanElement>(null), [pos, setPos] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const nav = yo.current?.parentElement; if (!nav) return;
    const medir = () => { const a = nav.querySelector<HTMLElement>("[aria-current]"); setPos(a ? { x: a.offsetLeft + parseFloat(getComputedStyle(a).paddingLeft), w: a.offsetWidth - parseFloat(getComputedStyle(a).paddingLeft) - parseFloat(getComputedStyle(a).paddingRight) } : null); };
    medir(); const o = new ResizeObserver(medir); o.observe(nav); return () => o.disconnect();
  }, [clave]);
  return <span ref={yo} aria-hidden="true" className={pos ? "indicador" : "hidden"} style={pos ? { transform: `translateX(${pos.x}px)`, width: pos.w } : undefined} />;
}
