import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { cargarSuministros } from "@/lib/suministros";
import { corta } from "@/lib/programa";
import { BarraImprimir } from "@/components/Imprimir";
import { Hoja } from "@/components/Hoja";
import { HojaSuministros } from "@/components/TablaSuministros";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Programa de suministros - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirSuministros({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ empresa?: string }> }) {
  const { id } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [x, ms] = await Promise.all([cargarSuministros(sb, id), cargarMembretes(sb)]);
  if (!x || x.sin) notFound();
  const m = elegirMembrete(ms, empresa, orgName), o = x.proyecto;
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  return <>
    <BarraImprimir volver={`/proyectos/${id}/programa/suministros`} />
    <Hoja horizontal m={m} titulo="Programas de erogaciones a costo directo" fecha={hoy} datos={<>
      <div>Obra: {o.nombre}</div>{o.cliente && <div>Cliente: {o.cliente}</div>}{o.ubicacion && <div>Ubicación: {o.ubicacion}</div>}
      <div>Periodo: {corta(x.de, true)} a {corta(x.a, true)}. En cada periodo van la cantidad y su importe, sin IVA.</div></>}>
      {x.sinFecha.length > 0 && <p className="mb-2 font-bold text-red-800">Faltan las fechas de {x.sinFecha.length} {x.sinFecha.length === 1 ? "concepto" : "conceptos"}: lo que necesitan no está repartido en los periodos.</p>}
      <HojaSuministros s={x.s} periodos={x.periodos} color={m.color} /></Hoja></>;
}
