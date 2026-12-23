// Números generadores: las medidas que respaldan la cantidad de cada concepto en una estimación (art. 132 del Reglamento de la LOPSRM).
// Total del renglón = las medidas que tenga × piezas. Una medida vacía no cuenta; un hueco (puerta, ventana) se resta.
export const MEDIDAS = ["largo", "ancho", "alto", "factor"] as const; // factor: lo que convierte a la unidad del concepto, ej. kg por metro de varilla
export type Medida = (typeof MEDIDAS)[number];
export type Renglon = { ubicacion: string; piezas: number; resta: boolean } & Record<Medida, number | null>;
export type Generadores = Record<string, Renglon[]>; // por id del concepto
export const MAX_RENGLONES = 200;

const r4 = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n)) * 1e4) / 1e4;
export const totalRenglon = (r: Renglon) => r4(MEDIDAS.reduce((s, k) => s * (r[k] ?? 1), r.piezas)) * (r.resta ? -1 : 1);
export const totalGenerador = (rs: Renglon[]) => r4(rs.reduce((s, r) => s + totalRenglon(r), 0));
// Cuántas medidas pide la unidad: m → 1, m2 → 2, m3 → 3. null: no se sabe (pza, kg, lote…)
export const medidasDe = (unidad: string) => { const u = unidad.trim().toLowerCase().replace(/\.$/, "").replace("²", "2").replace("³", "3"); return /^(m|ml|mts?)$/.test(u) ? 1 : /^m(ts?)?2$/.test(u) ? 2 : /^m(ts?)?3$/.test(u) ? 3 : null; };
