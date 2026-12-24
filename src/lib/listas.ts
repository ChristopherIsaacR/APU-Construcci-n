export const DIAS_VIGENCIA = 90;
export type Respaldo = { proveedor?: string | null; referencia?: string | null; cotizado_el?: string | null };
export function estadoPrecio(p: Respaldo, hoy = new Date()): "validado" | "vencido" | "sin validar" {
  if (!p.proveedor?.trim() || !p.referencia?.trim() || !p.cotizado_el) return "sin validar";
  const dias = (hoy.getTime() - Date.parse(p.cotizado_el)) / 864e5;
  return dias > DIAS_VIGENCIA ? "vencido" : "validado";
}
// Cambios de 25 % o más contra el catálogo se avisan para revisarlos
export const atipico = (antes: number, nuevo: number) => antes > 0 && Math.abs(nuevo / antes - 1) >= 0.25;
