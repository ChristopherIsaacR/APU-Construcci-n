import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { cargarEstimaciones } from "@/lib/cargarEstimaciones";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { corta, dia } from "@/lib/programa";
import { BarraImprimir } from "@/components/Imprimir";
import { Firmas, Hoja } from "@/components/Hoja";
import { HojaGeneradores } from "@/components/HojaGeneradores";

type P = { params: Promise<{ id: string; n: string }>; searchParams: Promise<{ empresa?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id, n } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Generadores estimación ${n.slice(0, 5)} - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirGeneradores({ params, searchParams }: P) {
  const { id, n } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [x, ms] = await Promise.all([cargarEstimaciones(sb, id), cargarMembretes(sb)]);
  const e = x?.lista.find(y => String(y.numero) === n);
  if (!x || !e || !x.p.entrega || !Object.keys(e.generadores).length) notFound();
  const o = x.p.proyecto, m = elegirMembrete(ms, empresa, orgName);
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  return <>
    <BarraImprimir volver={`/proyectos/${id}/estimaciones/${n}`} />
    <Hoja m={m} titulo="Números generadores" fecha={hoy} datos={<>
      <div>Estimación {e.numero}, del {corta(dia(e.de), true)} al {corta(dia(e.a), true)}</div><div>Obra: {o.nombre}</div>{o.cliente && <div>Cliente: {o.cliente}</div>}{o.ubicacion && <div>Ubicación: {o.ubicacion}</div>}</>}>
      <HojaGeneradores grupos={x.p.grupos} generadores={e.generadores} color={m.color} />
      <Firmas firmas={[{ titulo: "Elaboró", detalle: m.nombre }, { titulo: "Revisó", detalle: o.cliente ?? "Cliente" }]} /></Hoja></>;
}
