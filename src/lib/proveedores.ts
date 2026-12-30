import { estadoPrecio } from "./listas";

// Acepta AAAA-MM-DD, DD/MM/AAAA o la fecha que entrega Excel. Devuelve "" si no la entiende.
export function fechaISO(v: string) {
  const mx = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const t = mx ? `${mx[3]}-${mx[2].padStart(2, "0")}-${mx[1].padStart(2, "0")}` : v;
  const d = new Date(t);
  if (!v || Number.isNaN(d.getTime())) return "";
  const iso = d.toISOString().slice(0, 10);
  return /^\d{4}-/.test(t) && !iso.startsWith(t.slice(0, 10)) ? "" : iso;
}
export type Cotizacion = { insumo_id: string; precio: number; factor: number; cotizado_el: string | null; referencia: string | null; proveedor: string };
// Por insumo: la más barata entre las vigentes con respaldo; si no hay, la más reciente
export function elegir(cots: Cotizacion[], hoy = new Date()) {
  const porInsumo = new Map<string, Cotizacion[]>();
  for (const c of cots) porInsumo.set(c.insumo_id, [...(porInsumo.get(c.insumo_id) ?? []), c]);
  const unit = (c: Cotizacion) => Math.round(c.precio * c.factor * 1e4) / 1e4;
  return [...porInsumo.values()].map(cs => {
    const vigentes = cs.filter(c => estadoPrecio(c, hoy) === "validado").sort((a, b) => unit(a) - unit(b));
    const c = vigentes[0] ?? [...cs].sort((a, b) => (b.cotizado_el ?? "").localeCompare(a.cotizado_el ?? ""))[0];
    return { insumo_id: c.insumo_id, precio: unit(c), proveedor: c.proveedor, referencia: c.referencia, cotizado_el: c.cotizado_el };
  });
}
