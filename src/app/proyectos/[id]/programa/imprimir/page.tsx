import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { mxn } from "@/lib/fmt";
import { cantidadMx } from "@/lib/explosion";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { calcularPrograma, corta, dia, type DatosPrograma } from "@/lib/programa";
import { BarraImprimir } from "@/components/Imprimir";
import { Hoja } from "@/components/Hoja";
import { HojaPrograma } from "@/components/HojaPrograma";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Programa de obra - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirPrograma({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ empresa?: string }> }) {
  const { id } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [p, ms, { data }] = await Promise.all([cargarPresupuesto(sb, id), cargarMembretes(sb), sb.from("programas").select("datos").eq("project_id", id).maybeSingle()]);
  if (!p || !data) notFound();
  const d = data.datos as DatosPrograma, m = elegirMembrete(ms, empresa, orgName), o = p.proyecto;
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  return <>
    <BarraImprimir volver={`/proyectos/${id}/programa`} />
    <Hoja horizontal m={m} titulo="Programa de ejecución de los trabajos" fecha={hoy} datos={<>
      <div>Obra: {o.nombre}</div>{o.cliente && <div>Cliente: {o.cliente}</div>}{o.ubicacion && <div>Ubicación: {o.ubicacion}</div>}
      <div>Plazo: {corta(dia(d.inicio), true)} a {corta(dia(d.fin), true)} ({dia(d.fin) - dia(d.inicio) + 1} días naturales). Importes sin IVA.</div></>}>
      <HojaPrograma p={calcularPrograma(p.grupos, d)} color={m.color} dinero={mxn} cantidad={cantidadMx} /></Hoja></>;
}
