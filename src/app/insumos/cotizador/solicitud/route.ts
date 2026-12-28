import { ctx } from "@/lib/org";
import { materialesPara } from "@/lib/cargarCotizador";
import { crearXlsx, E } from "@/lib/xlsx";

// Excel para mandarle al proveedor: solo llena la columna "precio" y se sube tal cual en el cotizador
export async function GET(req: Request) {
  const pide = new URL(req.url).searchParams.get("obra") ?? "", obra = /^[0-9a-f-]{36}$/.test(pide) ? pide : undefined;
  const { sb } = await ctx();
  const r = await materialesPara(sb, obra);
  if (!r.insumos.length) return new Response("No hay materiales para cotizar.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const titulos = ["clave", "descripcion", "unidad", ...(r.obra ? ["cantidad"] : []), "precio"];
  const archivo = crearXlsx({ hoja: "Cotización", anchos: [14, 60, 10, ...(r.obra ? [14] : []), 16], encabezado: 1, filas: [{ celdas: titulos.map(v => ({ v, s: E.encabezado })) },
    ...r.insumos.map(i => ({ celdas: [{ v: i.clave, s: E.texto }, { v: i.descripcion, s: E.texto }, { v: i.unidad, s: E.texto }, ...(r.obra ? [{ v: Number((i.cantidad ?? 0).toFixed(4)), s: E.cantidad }] : []), { v: "", s: E.dinero }], alto: 15 * Math.ceil(i.descripcion.length / 55) || 15 }))] });
  const nombre = `Solicitud de precios${r.obra ? ` - ${r.obra}` : ""}`.replace(/[\\/:*?"<>|\r\n]/g, " ").slice(0, 120);
  return new Response(new Uint8Array(archivo), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "cache-control": "no-store",
    "content-disposition": `attachment; filename="solicitud-de-precios.xlsx"; filename*=UTF-8''${encodeURIComponent(nombre)}.xlsx` } });
}
