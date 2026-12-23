// Comparar textos y leer números de archivos. Sirve igual en el navegador y en el servidor.
// "Descripción " -> "descripcion"; "Clave insumo" -> "clave_insumo"
export const normaliza = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
// "1,234.50" o "$1 234,50" -> 1234.5
export function numero(v: string): number {
  let s = String(v).replace(/[$\s]/g, "");
  const coma = s.lastIndexOf(","), punto = s.lastIndexOf(".");
  // La coma es decimal si va al final y: hay puntos antes (1.234,50), no lleva exactamente 3 dígitos (224,14) o empieza con 0 (0,015). "1,234" = mil (México).
  const comaDecimal = coma > punto && (punto >= 0 || s.length - coma - 1 !== 3 || /^-?0,/.test(s));
  s = comaDecimal ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  return s === "" ? NaN : Number(s);
}
