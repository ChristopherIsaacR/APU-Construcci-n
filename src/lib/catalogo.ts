// Interpreta el catálogo de conceptos de una licitación: encuentra las columnas, las partidas y los conceptos, y busca qué matrices ya existen.
// No guarda nada ni usa IA: recibe las celdas del archivo y devuelve lo que entendió, para la vista previa.
import { normaliza, numero } from "./texto";

export type Campo = "clave" | "descripcion" | "unidad" | "cantidad";
export type Columnas = Record<Campo, number | null>; // posición de cada columna, contando desde 0
export type Formato = { encabezado: number; cols: Columnas }; // encabezado: fila de los títulos (-1 = no tiene)
export type ConceptoCat = { fila: number; clave: string; descripcion: string; unidad: string; cantidad: number; partida: number | null; aviso?: string };
export type Catalogo = { partidas: string[]; conceptos: ConceptoCat[]; problemas: { fila: number; texto: string }[] };
export type MatrizCat = { id: string; clave: string; descripcion: string; unidad: string; tipo: string };
type Celdas = unknown[][];

export const MAX_CONCEPTOS = 1000, MAX_DESC = 3000;
const texto = (v: unknown) => (v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).replace(/[ \t\u00a0]+/g, " ").trim();
export const letra = (i: number): string => (i >= 26 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

// ---------- Columnas ----------
const NOMBRES: Record<Campo, RegExp> = {
  clave: /^(clave|codigo|cod|cve|item|id|no|num|numero|n|partida|clave_.*|codigo_.*|no_.*|num_.*|numero_.*)$/,
  descripcion: /^(descripcion.*|conceptos?|concepto_.*|nombre|especificacion.*|trabajos?.*|actividad.*)$/,
  unidad: /^(unidad|unidades|unid|uni|ud|um|u|u_m|unidad_de_.*|unidad_medida)$/,
  cantidad: /^(cantidad.*|cant|volumen.*|vol)$/,
};
function columnasDe(fila: unknown[]): Columnas {
  const h = fila.map(normaliza), cols: Columnas = { clave: null, descripcion: null, unidad: null, cantidad: null };
  const busca = (r: RegExp, menos: (number | null)[] = []) => { const i = h.findIndex((x, k) => x && !menos.includes(k) && r.test(x)); return i < 0 ? null : i; };
  cols.unidad = busca(NOMBRES.unidad); cols.cantidad = busca(NOMBRES.cantidad);
  cols.descripcion = busca(/^descripcion/) ?? busca(NOMBRES.descripcion, [cols.unidad, cols.cantidad]);
  const usadas = [cols.descripcion, cols.unidad, cols.cantidad];
  // "Clave" gana a "No."; y si hay "Concepto" y "Descripción", el concepto es la clave
  cols.clave = busca(/^(clave|codigo|cve)/, usadas) ?? busca(/^conceptos?$/, usadas) ?? busca(NOMBRES.clave, usadas);
  return cols;
}
// Busca la fila de títulos en las primeras 60: la que tenga descripción, unidad y cantidad. null = no la encontró
export function detectar(filas: Celdas): Formato | null {
  for (let i = 0; i < Math.min(60, filas.length); i++) {
    const cols = columnasDe(filas[i] ?? []);
    if (cols.descripcion !== null && cols.unidad !== null && cols.cantidad !== null) return { encabezado: i, cols };
  }
  return null;
}

// ---------- Partidas y conceptos ----------
const ES_TOTAL = /^(sub_?total|total|gran_total|suma|importe_total|importe_de|monto|acumulado|i_v_a|iva|a_la_hoja|de_la_hoja)(_|$)/;
const ES_MAYUS = (t: string) => t === t.toUpperCase() && /\p{L}/u.test(t);

export function leerCatalogo(filas: Celdas, { encabezado, cols }: Formato): Catalogo {
  const r: Catalogo = { partidas: [], conceptos: [], problemas: [] };
  const v = (f: unknown[], c: Campo) => (cols[c] === null ? "" : texto(f[cols[c]!]));
  const titulos = encabezado >= 0 ? normaliza(v(filas[encabezado], "descripcion")) : "";

  type Titulo = { clave: string; nombre: string; previo?: Titulo | null; antes?: Titulo[] }; // previo y antes: cómo estaba todo, por si resulta ser un concepto
  let espera: Titulo | null = null;   // título leído que aún no tiene conceptos
  let padres: Titulo[] = [];          // "EDIFICIO A" › "Cimentación": los títulos que contienen al actual
  let partida: number | null = null, ultimo: ConceptoCat | null = null, seguida = false;

  const abrir = (t: Titulo) => {      // la partida se crea hasta que llega su primer concepto
    const nombre = [...padres, t].map(x => x.nombre).join(" / ").slice(0, 200);
    const ya = r.partidas.indexOf(nombre);
    partida = ya >= 0 ? ya : r.partidas.push(nombre) - 1;
  };
  // Por la clave: A contiene a A01 y 1 contiene a 1.2, pero 1 no contiene a 10. Sin claves no se puede saber
  const contiene = ({ clave: a }: Titulo, { clave: b }: Titulo) => {
    const x = a.replace(/[.\-\s]+$/, "").toLowerCase(), resto = b.toLowerCase().startsWith(x) ? b.slice(x.length) : "";
    return !!x && !!resto && !(/\d$/.test(x) && /^\d$/.test(resto));
  };

  for (let i = encabezado + 1; i < filas.length; i++) {
    const f = filas[i] ?? [], fila = i + 1, clave = v(f, "clave"), desc = v(f, "descripcion"), unidad = v(f, "unidad"), cant = v(f, "cantidad");
    if (!clave && !desc && !unidad && !cant) { seguida = false; continue; }
    if (titulos && normaliza(desc) === titulos) continue; // títulos repetidos en cada hoja
    if ([clave, desc].some(t => ES_TOTAL.test(normaliza(t))) && !(unidad && cant)) { seguida = false; continue; }
    const n = cant ? numero(cant) : NaN;

    if (unidad) { // concepto
      let d = desc, k = clave;
      // La descripción empezó arriba y la unidad viene en su última línea: es un solo concepto
      if (espera && !k && cols.clave !== null && espera.clave && seguida) { d = [espera.nombre, d].filter(Boolean).join(" "); k = espera.clave; padres = espera.antes ?? []; espera = espera.previo ?? null; }
      if (!d) { r.problemas.push({ fila, texto: `${k || "Sin clave"}: no tiene descripción.` }); continue; }
      if (cant && !(n >= 0 && n < 1e10)) { r.problemas.push({ fila, texto: `${k || d.slice(0, 60)}: la cantidad "${cant.slice(0, 30)}" no es un número válido.` }); continue; }
      if (espera) { abrir(espera); espera = null; }
      ultimo = { fila, clave: k.slice(0, 40), descripcion: d.slice(0, MAX_DESC), unidad: unidad.slice(0, 20), cantidad: Number((cant ? n : 0).toFixed(4)), partida };
      if (!(n > 0)) ultimo.aviso = "Sin cantidad en el catálogo: entra con 0.";
      r.conceptos.push(ultimo); seguida = true; continue;
    }
    if (cant && n > 0 && desc) { r.problemas.push({ fila, texto: `${clave || desc.slice(0, 60)}: tiene cantidad pero le falta la unidad.` }); seguida = false; continue; }
    const nombre = desc || clave;
    if (!nombre) continue;
    // Renglón sin clave pegado a un concepto: es la continuación de su descripción
    if (seguida && !clave && cols.clave !== null && ultimo?.clave && !espera && !ES_MAYUS(desc) || seguida && !clave && ultimo && !espera && /^\p{Ll}/u.test(desc)) {
      ultimo!.descripcion = `${ultimo!.descripcion} ${desc}`.slice(0, MAX_DESC); continue;
    }
    if (seguida && !clave && espera?.clave && !ES_MAYUS(desc)) { // descripción de varias líneas que empezó en el renglón de la clave
      espera.nombre += ` ${desc}`; continue; }
    // Título de partida. Si el anterior no tuvo conceptos, contiene a este
    const t: Titulo = { clave: desc ? clave : "", nombre, previo: espera, antes: padres };
    const conClave = !!t.clave && [...padres, ...(espera ? [espera] : [])].every(x => x.clave);
    if (conClave) padres = [...padres, ...(espera ? [espera] : [])].filter(x => contiene(x, t));
    else if (espera) padres = [espera];
    espera = t; seguida = true;
  }
  return r;
}

// Elige la hoja con más conceptos (los catálogos suelen traer carátula y resumen)
export function mejorHoja(hojas: { sheet: string; data: Celdas }[]) {
  const n = hojas.map(h => { const f = detectar(h.data); return f ? leerCatalogo(h.data, f).conceptos.length : 0; });
  return Math.max(0, n.indexOf(Math.max(...n)));
}

// ---------- Matrices que ya existen ----------
const IGUALES: Record<string, string> = { pieza: "pza", piezas: "pza", pzas: "pza", pz: "pza", mts: "m", mt: "m", ml: "m", metro: "m", metros: "m", mts2: "m2", mt2: "m2", mts3: "m3", mt3: "m3", kgs: "kg", kilo: "kg", kilos: "kg",
  tonelada: "ton", toneladas: "ton", t: "ton", lt: "l", lts: "l", litro: "l", litros: "l", hora: "hr", horas: "hr", h: "hr", jornada: "jor", lotes: "lote", salidas: "salida", sal: "salida" };
export const unidadBase = (u: string) => { const x = normaliza(u.normalize("NFKC")).replace(/_/g, ""); return IGUALES[x] ?? x; };
export const mismaUnidad = (a: string, b: string) => unidadBase(a) === unidadBase(b);
const huella = (d: string, u: string) => `${normaliza(d.normalize("NFKC"))}|${unidadBase(u)}`;

// matriz: la que ya existe. nueva: clave con la que se crearía. Los conceptos repetidos en varias partidas comparten matriz.
export type Destino = { grupo: string; nueva: string; matriz?: MatrizCat };
export function emparejar(conceptos: ConceptoCat[], matrices: MatrizCat[]): Destino[] {
  const porHuella = new Map<string, MatrizCat>();
  for (const m of matrices) if (m.tipo === "concepto" && !porHuella.has(huella(m.descripcion, m.unidad))) porHuella.set(huella(m.descripcion, m.unidad), m);
  const usadas = new Set(matrices.map(m => m.clave.toLowerCase())), nuevas = new Map<string, string>();
  let sin = 0;
  return conceptos.map(c => {
    const grupo = huella(c.descripcion, c.unidad);
    let nueva = nuevas.get(grupo);
    if (!nueva) {
      let base = c.clave;
      if (!base) { do base = `CON-${String(++sin).padStart(3, "0")}`; while (usadas.has(base.toLowerCase())); }
      nueva = base; // misma clave con otra descripción: CLAVE-2, CLAVE-3…
      for (let n = 2; usadas.has(nueva.toLowerCase()); n++) nueva = `${base.slice(0, 36)}-${n}`;
      nuevas.set(grupo, nueva);
      if (!porHuella.has(grupo)) usadas.add(nueva.toLowerCase());
    }
    return { grupo, nueva, matriz: porHuella.get(grupo) };
  });
}
