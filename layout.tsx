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
    <header className="bg-ink text-white border-b-4 border-hard"><nav className="max-w-5xl mx-auto px-4 py-3 flex gap-5 items-center">
      <Link href="/" className="font-bold">APU Construcción</Link>
      {user && <><Link href="/insumos">Insumos</Link><Link href="/apus">Matrices de APU</Link><Link href="/proyectos">Presupuestos</Link>
        <form action={salir} className="ml-auto"><button className="underline">Salir</button></form></>}
    </nav></header>
    <main className="max-w-5xl mx-auto p-4">{children}</main></body></html>);
}
