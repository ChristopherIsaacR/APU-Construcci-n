// Lectura de catálogos en Excel (.xlsx) o CSV, en el navegador. Devuelve filas como objetos con encabezados normalizados.
import leerExcel, { readSheet } from "read-excel-file/browser";
import { normaliza, numero } from "./texto";
export { normaliza, numero };

export const MAX_FILAS = 5000;
export const MAX_BYTES = 5 * 1024 * 1024;

// CSV con coma o punto y coma (Excel en español guarda con ;), comillas dobles y saltos de línea dentro de comillas
function parseCsv(texto: string, separador?: string): string[][] {
  const t = texto.replace(/^\uFEFF/, "");
  const primera = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = separador ?? ((primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ";" : ",");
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

// Excel guarda "CSV" con la codificación de Windows y "CSV UTF-8" con la otra: se prueba UTF-8 y, si no lo es, la de Windows
async function textoDe(file: File) {
  const b = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}
// Todas las hojas con sus celdas tal cual, para archivos que no empiezan con los encabezados
export async function leerHojas(file: File): Promise<{ sheet: string; data: unknown[][] }[]> {
  if (file.size > MAX_BYTES) throw new Error("El archivo pasa de 5 MB.");
  const nombre = file.name.toLowerCase();
  if (nombre.endsWith(".xlsx")) return (await leerExcel(file)) as unknown as { sheet: string; data: unknown[][] }[];
  if (!nombre.endsWith(".csv")) throw new Error(nombre.endsWith(".xls") ? "Es un Excel antiguo (.xls)." : "Usa un archivo .xlsx o .csv.");
  // Arriba puede venir el nombre de la obra, así que el separador se decide con varias líneas
  const t = await textoDe(file), lineas = t.split(/\r?\n/).slice(0, 80), con = (s: string) => lineas.filter(l => l.split(s).length > 3).length;
  return [{ sheet: file.name, data: parseCsv(t, con(";") > 0 && con(";") >= con(",") ? ";" : ",") }];
}

export async function leerArchivo(file: File): Promise<Record<string, string>[]> {
  if (file.size > MAX_BYTES) throw new Error("El archivo pasa de 5 MB.");
  const nombre = file.name.toLowerCase();
  let filas: unknown[][];
  if (nombre.endsWith(".csv")) filas = parseCsv(await textoDe(file));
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
