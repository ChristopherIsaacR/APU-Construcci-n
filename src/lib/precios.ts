// Cálculo de la actualización de precios: devuelve lo que cambiaría, sin guardar nada. Lo usa la vista previa.
import { campo, normaliza, numero } from "./importar";

export type InsumoPrecio = { id: string; clave: string; descripcion: string; unidad: string; tipo: string; precio: number };
// aviso: algo se ve raro, así que el renglón sale desmarcado hasta que el usuario lo confirme
export type Cambio = InsumoPrecio & { nuevo: number; pct: number | null; enLista?: string; aviso?: string; capturado?: number }; // capturado: como venía en la lista

const limpio = (v: number) => Number(v.toPrecision(12)); // quita ruido binario (1.0049999999)
// Centavos; 4 decimales si vale menos de un peso (clavo, alambre por gramo…)
const redondear = (v: number) => { const f = v >= 1 ? 100 : 1e4; return Math.round(limpio(v * f)) / f; };
const cambio = (i: InsumoPrecio, nuevo: number): Cambio => ({ ...i, nuevo, pct: i.precio > 0 ? (nuevo / i.precio - 1) * 100 : null });

export const porPorcentaje = (insumos: InsumoPrecio[], pct: number) =>
  insumos.map(i => cambio(i, redondear(i.precio * (1 + pct / 100)))).filter(c => c.nuevo !== c.precio && c.nuevo > 0);

const PRECIO = ["precio_nuevo", "nuevo_precio", "precio", "precio_unitario", "precio_lista", "precio_de_lista", "p_unitario", "p_u", "pu", "costo", "importe"];
const CLAVE = ["clave", "codigo", "clave_insumo", "sku"], DESC = ["descripcion", "producto", "articulo", "concepto", "nombre", "material"];
const sinComilla = (s: string) => s.replace(/^'/, ""); // la que agrega nuestra descarga para Excel
const k = (s: string) => normaliza(sinComilla(s).normalize("NFKC")); // NFKC: m³ = m3
const palabras = (s: string) => k(s).split("_").filter(p => p.length > 3);

export function porLista(insumos: InsumoPrecio[], filas: Record<string, string>[], quitarIva: boolean) {
  const cols = Object.keys(filas[0] ?? {});
  const colPrecio = PRECIO.find(p => cols.includes(p));
  if (!colPrecio) throw new Error(`No encontré la columna de precio. Ponle el encabezado "precio" en la primera fila. Encabezados que leí: ${cols.filter(Boolean).join(", ") || "ninguno"}.`);
  if (![...CLAVE, ...DESC].some(c => cols.includes(c))) throw new Error('No encontré la columna "clave" ni "descripcion", así que no puedo saber de qué insumo es cada precio.');
  const porClave = new Map(insumos.map(i => [i.clave.trim().toLowerCase(), i]));
  const porDesc = new Map<string, InsumoPrecio | null>(); // null = descripción repetida en el catálogo
  for (const i of insumos) porDesc.set(k(i.descripcion), porDesc.has(k(i.descripcion)) ? null : i);

  const cambios: Cambio[] = [], mismos: Cambio[] = [], problemas: string[] = [], faltan: { fila: number; texto: string }[] = [], vistos = new Set<string>();
  let iguales = 0, vacios = 0;
  filas.forEach((f, n) => {
    const fila = n + 2, clave = sinComilla(campo(f, ...CLAVE)).trim(), desc = sinComilla(campo(f, ...DESC)), quien = clave || desc;
    if (!quien && !f[colPrecio]) return;
    if (!f[colPrecio]) { vacios++; return; } // sin precio nuevo: se queda como está
    const p = numero(f[colPrecio]);
    if (!(p > 0 && p <= 1e9)) { problemas.push(`Fila ${fila} (${quien || "sin clave"}): el precio "${f[colPrecio]}" no es válido.`); return; }
    const d = desc ? porDesc.get(k(desc)) : undefined;
    const i = (clave && porClave.get(clave.toLowerCase())) || d;
    if (!i) {
      if (d === null) problemas.push(`Fila ${fila} (${desc}): hay varios insumos con esa descripción; pon la clave en la lista.`);
      else faltan.push({ fila, texto: [clave, desc].filter(Boolean).join(" · ") || "sin clave" });
      return;
    }
    if (vistos.has(i.id)) { problemas.push(`Fila ${fila} (${quien}): el insumo ${i.clave} ya salió antes en la lista; se usa el primer precio.`); return; }
    vistos.add(i.id);
    const c: Cambio = { ...cambio(i, quitarIva ? redondear(p / 1.16) : Math.round(limpio(p * 1e4)) / 1e4), capturado: p };
    if (c.nuevo === i.precio) { iguales++; mismos.push(c); return; }
    if (desc && k(desc) !== k(i.descripcion)) c.enLista = desc;
    const uni = campo(f, "unidad", "ud", "um"), a = palabras(desc), b = palabras(i.descripcion);
    const avisos = [
      uni && k(uni) !== k(i.unidad) && `La unidad no coincide: en tu catálogo es "${i.unidad}" y en la lista "${uni}".`,
      a.length > 0 && b.length > 0 && !a.some(x => b.includes(x)) && "La descripción de la lista parece de otro producto.",
      c.pct !== null && Math.abs(c.pct) >= 50 && "El cambio es muy grande.",
      c.nuevo === 0 && "El precio nuevo quedaría en cero.",
    ].filter(Boolean);
    if (avisos.length) c.aviso = avisos.join(" ");
    cambios.push(c);
  });
  cambios.sort((x, y) => Number(!!y.aviso) - Number(!!x.aviso)); // primero lo que hay que revisar
  return { cambios, mismos, iguales, vacios, faltan, problemas };
}
