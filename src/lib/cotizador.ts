// Cotizador: qué precio se usa de todos los que dieron los proveedores. La base aplica la misma regla en usar_cotizaciones() (migración 0017).
export type Cotizacion = { id: string; insumo_id: string; proveedor: string; capturado: number; contenido: number; presentacion: string | null; con_iva: boolean; precio: number; fecha: string; vence: string | null; nota: string | null };
export type InsumoCot = { id: string; clave: string; descripcion: string; unidad: string; tipo: string; precio: number; fijo: string | null; cantidad?: number };
export const TIPOS_COTIZABLES = ["material", "herramienta", "subcontrato"]; // la mano de obra sale del FSR y la maquinaria de su costo por hora

export const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const hoyMx = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }); // 2026-12-24
// Precio por unidad del insumo, sin IVA
export const porUnidad = (capturado: number, contenido: number, conIva: boolean) => Math.round(Number((capturado / contenido / (conIva ? 1.16 : 1) * 1e4).toPrecision(12))) / 1e4;
export const vencida = (c: { vence: string | null }, hoy: string) => !!c.vence && c.vence < hoy;
// La más barata vigente, o la del proveedor fijo. Recibe la última cotización de cada proveedor.
export const elegida = <T extends Pick<Cotizacion, "proveedor" | "precio" | "vence">>(cs: T[], fijo: string | null, hoy: string): T | null =>
  cs.filter(c => !vencida(c, hoy) && (!fijo || llano(c.proveedor) === llano(fijo))).reduce<T | null>((m, c) => (!m || c.precio < m.precio ? c : m), null);
// Cómo quedaría el precio al agregar una cotización nueva (reemplaza a la anterior del mismo proveedor, si no es más vieja)
export function alAgregar(cs: Cotizacion[], fijo: string | null, n: Pick<Cotizacion, "proveedor" | "precio" | "vence" | "fecha">, hoy: string) {
  const previa = cs.find(c => llano(c.proveedor) === llano(n.proveedor));
  if (previa && previa.fecha > n.fecha) return elegida<Pick<Cotizacion, "proveedor" | "precio" | "vence">>(cs, fijo, hoy);
  return elegida<Pick<Cotizacion, "proveedor" | "precio" | "vence">>([...cs.filter(c => c !== previa), n], fijo, hoy);
}
