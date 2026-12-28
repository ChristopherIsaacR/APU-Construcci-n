"use client";
import Link, { Enviar, Indicador, useNavegacion } from "@/components/Navegacion";
import { Ayuda } from "./Ayuda";
import { Dos } from "./Pestanas";
import { IconExit } from "./icons";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const INICIO = /^\/($|login|buscar|proyectos\/importar)/, OBRA = /^\/proyectos\/([0-9a-f-]{36})/;
// En el inicio solo está «Salir»: los catálogos se abren desde la página. Al entrar a una obra o a un catálogo aparece el menú,
// y recuerda la obra abierta para poder regresar a ella.
export function Menu({ salir }: { salir: () => Promise<void> }) {
  const real = usePathname(), { hacia } = useNavegacion(), ruta = hacia?.split(/[?#]/)[0] ?? real, lista = useRef<HTMLElement>(null), [obra, setObra] = useState("");
  useEffect(() => {
    const id = OBRA.exec(ruta)?.[1] ?? (INICIO.test(ruta) ? "" : sessionStorage.getItem("obra") ?? "");
    sessionStorage.setItem("obra", id); setObra(id);
    const l = lista.current, a = l?.querySelector<HTMLElement>("[aria-current]"); if (l && a) l.scrollLeft = a.offsetLeft - (l.clientWidth - a.offsetWidth) / 2;
  }, [ruta]);
  const secciones: [string, string, RegExp, string][] = [
    obra ? [`/proyectos/${obra}`, "Obra", /^\/proyectos/, "la que abriste"] : ["/", "Obras", /^\/proyectos/, "todas"], ["/insumos", "Insumos", /^\/insumos(?!\/cotizador)/, "materiales y sueldos"],
    [`/insumos/cotizador${obra && `?obra=${obra}`}`, "Cotizador", /^\/insumos\/cotizador/, "proveedores"], ["/apus", "Matrices", /^\/apus/, "precios armados"], ["/importar", "Importar", /^\/importar/, "desde Excel"]];
  return <>
    {!INICIO.test(ruta) && <nav ref={lista} aria-label="Secciones" className="relative col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1 min-w-0 flex overflow-x-auto [scrollbar-width:none] -mx-4 px-1 md:mx-0 md:px-0 border-t border-line md:border-0">
      {secciones.map(([a, t, r, d]) => <Link key={t} href={a} className="menu" aria-current={r.test(ruta) ? "page" : undefined}><Dos a={t} b={d} /></Link>)}<Indicador clave={ruta + obra} /></nav>}
    <div className="row-start-1 col-start-2 md:col-start-3 justify-self-end flex gap-2"><Ayuda /><form action={salir}><Enviar className="btn2 salir" title="Cerrar tu sesión"><IconExit />Salir</Enviar></form></div>
  </>;
}
