import "./globals.css";
import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { supabaseServer } from "@/lib/supabase-server";
import { salir } from "./actions";
import { SessionKeeper } from "@/components/SessionKeeper";
export const metadata: Metadata = { title: "APU Construcción", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#1c2530" };
export default async function Root({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  return (<html lang="es"><body><SessionKeeper />
    <header className="bg-ink text-white border-b-4 border-hard"><nav className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap gap-x-5 gap-y-2 items-center">
      <Link href="/" className="shrink-0" aria-label="Inicio">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-rocal-header.png" alt="Rocal Consultoría y Construcciones" width={150} height={44} className="h-11 w-auto" /></Link>
      {user && <><Link href="/insumos">Insumos</Link><Link href="/agente">Consultas</Link><Link href="/proveedores">Proveedores</Link><Link href="/precios">Precios por región</Link><Link href="/apus">Matrices de APU</Link><Link href="/proyectos">Presupuestos</Link><Link href="/importar">Importar</Link>
  <form action={salir} className="ml-auto"><button className="underline">Salir</button></form></>}
    </nav></header>
    <main className="max-w-5xl mx-auto p-4">{children}</main></body></html>);
}
