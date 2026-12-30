import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { cargarAnalisis } from "@/lib/analisis";
import { Espacio } from "@/components/Espacio";

export default async function HojaPresupuesto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ c?: string }> }) {
  const { id } = await params, { c } = await searchParams;
  const { sb, canWrite } = await ctx();
  const datos = await cargarPresupuesto(sb, id);
  if (!datos) notFound();
  const sel = datos.conceptos.find(x => x.id === c) ?? datos.grupos.flatMap(g => g.conceptos)[0];
  const edita = canWrite && !datos.entrega;
  // Entregado: los precios están congelados, así que no se muestra la matriz actual
  const [an, apus] = await Promise.all([
    sel && !datos.entrega ? cargarAnalisis(sb, sel.apu_id, [], id) : null,
    edita ? todas<{ id: string; clave: string; descripcion: string; unidad: string }>((a, b) => sb.from("apus").select("id,clave,descripcion,unidad").eq("tipo", "concepto").order("clave").order("id").range(a, b)) : [],
  ]);
  return <Espacio id={id} nombre={datos.proyecto.nombre} grupos={datos.grupos} subtotal={datos.subtotal} iva={datos.iva} total={datos.total}
    edita={edita} entregado={!!datos.entrega} sel={sel?.id} apus={apus}
    desglose={an && { lineas: an.lineas, herr: an.herr, seg: an.seg, cd: an.cd, pu: an.pu }} />;
}
