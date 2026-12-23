import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { cargarEstimaciones } from "@/lib/cargarEstimaciones";
import { calcularEstimaciones } from "@/lib/estimaciones";
import { cargarMembretes, elegirMembrete } from "@/lib/membretes";
import { corta, dia } from "@/lib/programa";
import { BarraImprimir } from "@/components/Imprimir";
import { Firmas, Hoja } from "@/components/Hoja";
import { HojaEstimacion } from "@/components/HojaEstimacion";

type P = { params: Promise<{ id: string; n: string }>; searchParams: Promise<{ empresa?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id, n } = await params;
  const { sb } = await ctx();
  const { data } = await sb.from("projects").select("nombre").eq("id", id).maybeSingle();
  return { title: `Estimación ${n.slice(0, 5)} - ${data?.nombre ?? "obra"}` };
}

export default async function ImprimirEstimacion({ params, searchParams }: P) {
  const { id, n } = await params;
  const { empresa } = await searchParams;
  const { sb, orgName } = await ctx();
  const [x, ms] = await Promise.all([cargarEstimaciones(sb, id), cargarMembretes(sb)]);
  const i = x?.lista.findIndex(e => String(e.numero) === n) ?? -1;
  if (!x || i < 0 || !x.p.entrega) notFound();
  const { p, lista } = x, o = p.proyecto, e = lista[i], m = elegirMembrete(ms, empresa, orgName), iva = Number(o.iva_pct);
  const hoy = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  return <>
    <BarraImprimir volver={`/proyectos/${id}/estimaciones/${n}`} />
    <Hoja horizontal m={m} titulo={`Estimación ${e.numero}`} fecha={hoy} datos={<>
      <div>Obra: {o.nombre}</div>{o.cliente && <div>Cliente: {o.cliente}</div>}{o.ubicacion && <div>Ubicación: {o.ubicacion}</div>}
      <div>Periodo: {corta(dia(e.de), true)} a {corta(dia(e.a), true)}</div></>}>
      <HojaEstimacion r={calcularEstimaciones(p.conceptos, iva, lista.slice(0, i + 1))[i]} grupos={p.grupos} iva={iva} anticipoPct={e.condiciones.anticipo_pct} color={m.color} />
      <Firmas firmas={[{ titulo: "Elaboró", detalle: m.nombre }, { titulo: "Autorizó", detalle: o.cliente ?? "Cliente" }]} /></Hoja></>;
}
