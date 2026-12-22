import { ctx } from "@/lib/org";
import { TIPOS } from "@/lib/fmt";
import { cargarExplosion, cargos } from "@/lib/explosion";

// Texto seguro para CSV: entre comillas, y sin que Excel lo tome como fórmula (=, +, -, @)
const t = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"`;
const n = (v: number, d: number) => String(Number(v.toFixed(d)));

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await ctx();
  const e = await cargarExplosion(sb, id);
  if (!e) return new Response("No se encontró el presupuesto.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const orden = Object.keys(TIPOS);
  const filas = [
    ["Tipo", "Clave", "Insumo", "Unidad", "Cantidad", "Precio", "Importe", "% del costo"].map(t),
    ...[...e.renglones].sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo)) // dentro de cada tipo siguen de mayor a menor
      .map(r => [t(TIPOS[r.tipo] ?? r.tipo), t(r.clave), t(r.descripcion), t(r.unidad), n(r.cantidad, 4), n(r.precio, 4), n(r.importe, 2), n(r.pct, 2)]),
    ...cargos(e).map(([titulo, v]) => [t("Cargo"), t(""), t(`${titulo} (% de mano de obra)`), t(""), "", "", n(v, 2), n(e.total ? v / e.total * 100 : 0, 2)]),
    [t(""), t(""), t("Costo directo de la obra"), t(""), "", "", n(e.total, 2), ""],
  ];
  const nombre = `Explosión de insumos - ${e.proyecto.nombre}`.replace(/[\\/:*?"<>|\r\n]/g, " ").slice(0, 120);
  return new Response("\uFEFF" + filas.map(f => f.join(",")).join("\r\n"), { headers: { // BOM: para que Excel muestre bien los acentos
    "content-type": "text/csv; charset=utf-8", "cache-control": "no-store",
    "content-disposition": `attachment; filename="explosion.csv"; filename*=UTF-8''${encodeURIComponent(nombre)}.csv` } });
}
