import "./globals.css";
import Link, { BarraCarga, Navegacion } from "@/components/Navegacion";
import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { sesion } from "@/lib/org";
import { salir } from "./actions";
import { Contenido } from "@/components/Esqueleto";
import { Menu } from "@/components/Menu";
import { SessionKeeper } from "@/components/SessionKeeper";
// Letra de toda la app. Las hojas para PDF conservan la suya (.hoja en globals.css).
const letra = Figtree({ subsets: ["latin"], display: "swap" });
export const metadata: Metadata = { title: "APU Construcción", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#14245c" };
export default async function Root({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await sesion();
  return (<html lang="es"><body className={letra.className}><SessionKeeper /><Navegacion>
    <header className="bg-white border-b-[5px] border-navy relative md:sticky md:top-0 z-30"><div className="max-w-5xl mx-auto px-4 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center">
      <Link href="/" className="justify-self-start py-2" aria-label="Inicio">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-rocal-header.png" alt="Rocal Consultoría y Construcciones" width={137} height={40} className="h-10 w-auto" /></Link>
      {user && <Menu salir={salir} />}
    </div><BarraCarga /></header>
    <main className="max-w-5xl mx-auto p-4"><Contenido>{children}</Contenido></main></Navegacion></body></html>);
}
