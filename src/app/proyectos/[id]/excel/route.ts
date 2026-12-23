import { ctx } from "@/lib/org";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { presupuestoXlsx } from "@/lib/presupuesto-excel";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await ctx();
  const d = await cargarPresupuesto(sb, id);
  if (!d) return new Response("No se encontró el presupuesto.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const fecha = new Date(`${d.proyecto.fecha}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  const nombre = `Presupuesto - ${d.proyecto.nombre}`.replace(/[\\/:*?"<>|\r\n]/g, " ").slice(0, 120);
  return new Response(new Uint8Array(presupuestoXlsx(d, fecha)), { headers: {
    "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "cache-control": "no-store",
    "content-disposition": `attachment; filename="presupuesto.xlsx"; filename*=UTF-8''${encodeURIComponent(nombre)}.xlsx` } });
}
