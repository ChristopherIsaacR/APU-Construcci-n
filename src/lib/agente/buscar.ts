const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "en", "con", "por", "para", "un", "una", "y", "proyecto", "obra", "m2", "m3", "ml"]);
export const palabras = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .split(/[^a-z0-9]+/).filter(p => p && !VACIAS.has(p)).map(p => (p.length > 3 ? p.replace(/s$/, "") : p));
// Coincide si el texto contiene todas las palabras pedidas. Sin palabras, no filtra.
export function coincide(texto: string, pedido: string) {
  const t = new Set(palabras(texto));
  return palabras(pedido).every(p => t.has(p));
}
