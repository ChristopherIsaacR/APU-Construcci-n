export const mxn = (n: number | string | null) => Number(n ?? 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
// Texto seguro para CSV: entre comillas, y sin que Excel lo tome como fórmula (=, +, -, @)
export const csvTexto = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"`;
export const TIPOS: Record<string, string> = { material: "Material", mano_obra: "Mano de obra", maquinaria: "Maquinaria", herramienta: "Herramienta", subcontrato: "Subcontrato" };
export const TIPOS_APU: Record<string, string> = { concepto: "Concepto", basico: "Básico", cuadrilla: "Cuadrilla" };

// Importe con letra, como se escribe en presupuestos y facturas: "MIL DOSCIENTOS PESOS 50/100 M.N."
const UNI = ["", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE",
  "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIÚN", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
const DEC = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const CEN = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
function menorMil(n: number): string {
  if (n === 100) return "CIEN";
  const c = Math.floor(n / 100), r = n % 100;
  const resto = r < 30 ? UNI[r] : DEC[Math.floor(r / 10)] + (r % 10 ? " Y " + UNI[r % 10] : "");
  return [CEN[c], resto].filter(Boolean).join(" ");
}
function enteroALetras(n: number): string {
  if (n === 0) return "CERO";
  const millones = Math.floor(n / 1e6), miles = Math.floor((n % 1e6) / 1000), resto = n % 1000;
  return [
    millones ? (millones === 1 ? "UN MILLÓN" : `${enteroALetras(millones)} MILLONES`) : "",
    miles ? (miles === 1 ? "MIL" : `${menorMil(miles)} MIL`) : "",
    resto ? menorMil(resto) : "",
  ].filter(Boolean).join(" ");
}
export function importeConLetra(v: number | string | null) {
  const n = Math.round(Math.abs(Number(v ?? 0)) * 100);
  const enteros = Math.floor(n / 100), cent = n % 100;
  const de = enteros >= 1e6 && enteros % 1e6 === 0 ? " DE" : ""; // "UN MILLÓN DE PESOS"
  return `${enteroALetras(enteros)}${de} ${enteros === 1 ? "PESO" : "PESOS"} ${String(cent).padStart(2, "0")}/100 M.N.`;
}
