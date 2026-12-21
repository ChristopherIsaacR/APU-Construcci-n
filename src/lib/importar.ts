// Lectura de catálogos en Excel (.xlsx) o CSV, en el navegador. Devuelve filas como objetos con encabezados normalizados.
import { readSheet } from "read-excel-file/browser";

export const MAX_FILAS = 5000;
export const MAX_BYTES = 5 * 1024 * 1024;

// "Descripción " -> "descripcion"; "Clave insumo" -> "clave_insumo"
export const normaliza = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// CSV con coma o punto y coma (Excel en español guarda con ;), comillas dobles y saltos de línea dentro de comillas
function parseCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, "");
  const primera = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ";" : ",";
  const filas: string[][] = []; let fila: string[] = []; let celda = ""; let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { celda += '"'; i++; } else if (c === '"') comillas = false; else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(celda); celda = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; fila.push(celda); filas.push(fila); fila = []; celda = ""; }
    else celda += c;
  }
  if (celda !== "" || fila.length) { fila.push(celda); filas.push(fila); }
  return filas.filter(f => f.some(x => x.trim() !== ""));
}

export async function leerArchivo(file: File): Promise<Record<string, string>[]> {
  if (file.size > MAX_BYTES) throw new Error("El archivo pasa de 5 MB.");
  const nombre = file.name.toLowerCase();
  let filas: unknown[][];
  if (nombre.endsWith(".csv")) filas = parseCsv(await file.text());
  else if (nombre.endsWith(".xlsx")) filas = (await readSheet(file)) as unknown[][];
  else throw new Error("Usa un archivo .xlsx o .csv.");
  if (filas.length < 2) throw new Error("El archivo no tiene filas de datos (la primera fila debe ser de encabezados).");
  if (filas.length - 1 > MAX_FILAS) throw new Error(`El archivo tiene ${filas.length - 1} filas; el máximo es ${MAX_FILAS}.`);
  const enc = filas[0].map(normaliza);
  return filas.slice(1).map(f => Object.fromEntries(enc.map((h, i) => [h, f[i] == null ? "" : String(f[i]).trim()])));
}

// Toma el primer encabezado que exista entre varios nombres posibles
export const campo = (r: Record<string, string>, ...nombres: string[]) => { for (const n of nombres) if (r[n] !== undefined && r[n] !== "") return r[n]; return ""; };

// "Mano de obra", "MO", "mano_obra" -> mano_obra
export function tipoInsumo(v: string): string | null {
  const t = normaliza(v);
  if (!t) return null;
  if (["material", "materiales", "mat"].includes(t)) return "material";
  if (["mano_de_obra", "mano_obra", "mo", "m_o"].includes(t)) return "mano_obra";
  if (["maquinaria", "equipo", "maquinaria_y_equipo", "maq", "eq"].includes(t)) return "maquinaria";
  if (["herramienta", "herramientas", "her"].includes(t)) return "herramienta";
  if (["subcontrato", "subcontratos", "sub"].includes(t)) return "subcontrato";
  return null;
}
export function tipoMatriz(v: string): string {
  const t = normaliza(v);
  if (["basico", "basicos", "auxiliar", "aux"].includes(t)) return "basico";
  if (["cuadrilla", "cuadrillas", "cua"].includes(t)) return "cuadrilla";
  return "concepto";
}
// "1,234.50" o "$1 234,50" -> 1234.5
export function numero(v: string): number {
  let s = String(v).replace(/[$\s]/g, "");
  const coma = s.lastIndexOf(","), punto = s.lastIndexOf(".");
  // La coma es decimal si va al final y: hay puntos antes (1.234,50), no lleva exactamente 3 dígitos (224,14) o empieza con 0 (0,015). "1,234" = mil (México).
  const comaDecimal = coma > punto && (punto >= 0 || s.length - coma - 1 !== 3 || /^-?0,/.test(s));
  s = comaDecimal ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  return s === "" ? NaN : Number(s);
}
