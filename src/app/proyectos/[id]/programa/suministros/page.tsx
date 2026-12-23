import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { cargarMembretes } from "@/lib/membretes";
import { cargarSuministros } from "@/lib/suministros";
import { corta } from "@/lib/programa";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { TablaSuministros } from "@/components/TablaSuministros";

export default async function Suministros({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await ctx();
  const [x, membretes] = await Promise.all([cargarSuministros(sb, id), cargarMembretes(sb)]);
  if (!x) notFound();
  const base = `/proyectos/${id}`, aviso = "border-l-4 border-amber-500 bg-amber-50 p-3 text-sm";
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Materiales, mano de obra y maquinaria por periodo</h1><p className="font-medium">{x.proyecto.nombre}</p>
        <p className="text-sm text-slate-600 max-w-2xl">Cuánto se necesita de cada cosa y cuándo, según el programa de obra. Los importes son a costo directo: sin indirectos, utilidad ni IVA.</p></div>
      <div className="flex flex-wrap gap-2">{!x.sin && <ElegirEmpresa href={`${base}/programa/suministros/imprimir`} texto="Descargar PDF" membretes={membretes} principal />}<Link href={`${base}/programa`} className="btn2">Volver al programa</Link></div></div>
    {x.sin === "programa" ? <div className={aviso}><b>Primero haz el programa de obra.</b><p>De ahí salen las fechas para saber cuándo se necesita cada cosa. <Link className="underline" href={`${base}/programa`}>Abrir el programa</Link></p></div>
    : x.sin ? <div className={aviso}><b>Los conceptos de este presupuesto no tienen insumos.</b><p>Agrégalos en sus matrices para saber qué se necesita. <Link className="underline" href={base}>Volver al presupuesto</Link></p></div>
    : <>
      {x.vacias.length > 0 && <div className={aviso}><b>Faltan insumos en esta lista.</b><p>{x.vacias.length === 1 ? "Esta matriz está vacía" : "Estas matrices están vacías"}: {x.vacias.join(", ")}.</p></div>}
      {x.sinFecha.length > 0 && <div className={aviso}><b>{x.sinFecha.length === 1 ? "Un concepto no tiene fechas" : `${x.sinFecha.length} conceptos no tienen fechas`}: {x.sinFecha.slice(0, 8).join(", ")}{x.sinFecha.length > 8 && "…"}</b><p>Lo que necesitan cuenta en el total, pero no aparece en ningún periodo. <Link className="underline" href={`${base}/programa`}>Ponerles fechas</Link></p></div>}
      {x.entrega && x.s.cambiaron && <div className={aviso}><b>Alguna matriz cambió después de entregar el presupuesto.</b><p>Los totales son los que entregaste. Lo que toca en cada periodo es aproximado.</p></div>}
      <p className="text-sm">Del {corta(x.de, true)} al {corta(x.a, true)}. Para verlo por semana, quincena o mes, cámbialo en <Link className="underline" href={`${base}/programa`}>el programa de obra</Link>.</p>
      <TablaSuministros s={x.s} periodos={x.periodos} />
      <p className="text-sm text-slate-600">Es cuando se usa cada cosa en la obra. Pide los materiales antes, según lo que tarde tu proveedor.</p></>}
  </div>;
}
