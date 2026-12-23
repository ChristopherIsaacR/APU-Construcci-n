// Programa de obra: cuándo se hace cada concepto y cuánto dinero se ejecuta en cada periodo
// (art. 45, apartado A, fracción X del Reglamento de la Ley de Obras Públicas y Servicios Relacionados con las Mismas).
// El importe de cada concepto se reparte parejo entre sus días de trabajo. Los importes van sin IVA.
import type { Grupo } from "./presupuesto";

export type Periodo = "semana" | "quincena" | "mes";
export type DatosPrograma = { inicio: string; fin: string; semana: 5 | 6 | 7; periodo: Periodo; fechas: Record<string, [string, string]> }; // semana: días que se trabajan; fechas: id del concepto → inicio y fin
export const MAX_DIAS = 1830; // cinco años

// Los días se manejan como número (días desde 1970) para no depender de la zona horaria
export const dia = (f: string) => Math.round(Date.parse(`${f}T00:00:00Z`) / 864e5);
export const iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const fechaOk = (f: string) => /^20\d\d-\d\d-\d\d$/.test(f) && !Number.isNaN(dia(f)) && iso(dia(f)) === f;
export const corta = (n: number, anio = false) => new Date(n * 864e5).toLocaleDateString("es-MX", { day: "numeric", month: "short", ...(anio && { year: "numeric" }), timeZone: "UTC" });
const semanaDe = (n: number) => (n + 3) % 7; // 0 = lunes … 6 = domingo
export const habil = (n: number, semana: number) => semanaDe(n) < semana;

export type Tramo = { de: number; a: number; nombre: string };
export function periodos(de: number, a: number, tipo: Periodo): Tramo[] {
  const r: Tramo[] = [];
  for (let n = de; n <= a;) {
    const d = new Date(n * 864e5), y = d.getUTCFullYear(), m = d.getUTCMonth(), finMes = Math.round(Date.UTC(y, m + 1, 0) / 864e5);
    const hasta = Math.min(a, tipo === "semana" ? n + 6 - semanaDe(n) : tipo === "quincena" && d.getUTCDate() <= 15 ? Math.round(Date.UTC(y, m, 15) / 864e5) : finMes);
    const mes = d.toLocaleDateString("es-MX", { month: "short", year: "numeric", timeZone: "UTC" });
    r.push({ de: n, a: hasta, nombre: tipo === "mes" ? mes : n === hasta ? corta(n) : `${corta(n)} – ${corta(hasta)}` });
    n = hasta + 1;
  }
  return r;
}

export type FilaPrograma = { id: string; clave: string; descripcion: string; unidad: string; cantidad: number; importe: number; de?: number; a?: number; dias: number; montos: number[]; partes: number[] }; // partes: qué fracción del concepto se hace en cada periodo
export type GrupoPrograma = { id: string | null; nombre: string; subtotal: number; de?: number; a?: number; parejo: boolean; montos: number[]; filas: FilaPrograma[] }; // parejo: todos sus conceptos llevan las mismas fechas
const r2 = (n: number) => Math.round(n * 100) / 100;
const suma = (filas: number[][], n: number) => Array.from({ length: n }, (_, i) => r2(filas.reduce((s, f) => s + (f[i] ?? 0), 0)));

export function calcularPrograma(grupos: Grupo[], d: DatosPrograma) {
  const rango = (id: string) => { const f = d.fechas[id]; if (!f || !fechaOk(f[0]) || !fechaOk(f[1])) return null; const de = dia(f[0]), a = dia(f[1]); return de <= a ? { de, a } : null; };
  const todos = grupos.flatMap(g => g.conceptos), rangos = new Map(todos.map(c => [c.id, rango(c.id)]));
  const v = [...rangos.values()].filter(x => x !== null);
  const de = v.reduce((s, x) => Math.min(s, x.de), Infinity), a = v.reduce((s, x) => Math.max(s, x.a), -Infinity);
  const largo = v.length && a - de < MAX_DIAS * 2, ps = largo ? periodos(de, a, d.periodo) : [];
  // Días de trabajo acumulados, para contar los de cualquier tramo con una resta
  const ac = [0]; if (largo) for (let n = de; n <= a; n++) ac.push(ac[n - de] + (habil(n, d.semana) ? 1 : 0));
  const cuenta = (x: number, y: number) => y < x ? 0 : ac[y - de + 1] - ac[x - de];
  const salida: GrupoPrograma[] = grupos.filter(g => g.conceptos.length).map(g => {
    const filas = g.conceptos.map((c): FilaPrograma => {
      const x = rangos.get(c.id), base = { id: c.id, clave: c.clave, descripcion: c.descripcion, unidad: c.unidad, cantidad: c.cantidad, importe: c.importe };
      if (!x || !largo) return { ...base, dias: 0, montos: ps.map(() => 0), partes: ps.map(() => 0) };
      const dias = cuenta(x.de, x.a), total = dias || x.a - x.de + 1; // si solo cae en días de descanso, se reparte entre los días naturales
      let antes = 0, previos = 0; const partes: number[] = []; // se redondea el acumulado: así los periodos suman exactamente el importe
      const montos = ps.map(p => { const hasta = Math.min(p.a, x.a), hechos = hasta < x.de ? 0 : dias ? cuenta(x.de, hasta) : hasta - x.de + 1, acum = r2(c.importe * hechos / total), m = r2(acum - antes); antes = acum; partes.push((hechos - previos) / total); previos = hechos; return m; });
      return { ...base, de: x.de, a: x.a, dias, montos, partes };
    });
    const con = filas.filter(f => f.de !== undefined);
    return { id: g.id, nombre: g.nombre, subtotal: g.subtotal, filas, montos: suma(filas.map(f => f.montos), ps.length), parejo: con.length === filas.length && filas.every(f => f.de === filas[0].de && f.a === filas[0].a),
      ...(con.length && { de: Math.min(...con.map(f => f.de!)), a: Math.max(...con.map(f => f.a!)) }) };
  });
  const totales = suma(salida.map(g => g.montos), ps.length); let s = 0;
  const acumulado = totales.map(t => (s = r2(s + t)));
  const filas = salida.flatMap(g => g.filas), puesta = (id: string) => (d.fechas[id] ?? []).some(Boolean);
  return { grupos: salida, periodos: ps, totales, acumulado, total: r2(filas.reduce((x, f) => x + f.importe, 0)), ...(largo && { de, a }),
    sinFecha: filas.filter(f => f.de === undefined && !puesta(f.id)), malas: filas.filter(f => f.de === undefined && puesta(f.id)), // malas: a medias o con el fin antes del inicio
    descanso: filas.filter(f => f.de !== undefined && !f.dias),
    fuera: fechaOk(d.inicio) && fechaOk(d.fin) ? filas.filter(f => f.de !== undefined && (f.de < dia(d.inicio) || f.a! > dia(d.fin))) : [] };
}
export const revisarPlazo = (d: Pick<DatosPrograma, "inicio" | "fin">) => !fechaOk(d.inicio) || !fechaOk(d.fin) ? "Escribe cuándo empieza y cuándo termina la obra."
  : dia(d.fin) < dia(d.inicio) ? "La obra termina antes de empezar. Revisa las fechas." : dia(d.fin) - dia(d.inicio) >= MAX_DIAS ? "El programa puede durar hasta cinco años." : null;

// Primera propuesta: las partidas una tras otra, cada una con un plazo según lo que cuesta. Si solo hay una, se hace con sus conceptos.
export function proponer(grupos: Grupo[], d: Pick<DatosPrograma, "inicio" | "fin" | "semana">): Record<string, [string, string]> {
  const dias: number[] = []; for (let n = dia(d.inicio); n <= dia(d.fin); n++) if (habil(n, d.semana)) dias.push(n);
  if (!dias.length) dias.push(dia(d.inicio));
  const con = grupos.filter(g => g.conceptos.length);
  const partes = con.length > 1 ? con.map(g => ({ ids: g.conceptos.map(c => c.id), peso: g.subtotal })) : (con[0]?.conceptos ?? []).map(c => ({ ids: [c.id], peso: c.importe }));
  const minimo = partes.reduce((s, p) => s + p.peso, 0) * 0.02 || 1, pesos = partes.map(p => Math.max(p.peso, minimo)), total = pesos.reduce((s, p) => s + p, 0), W = dias.length;
  let ac = 0; const r: Record<string, [string, string]> = {};
  partes.forEach((p, i) => { const de = Math.min(W - 1, Math.round(W * ac / total)); ac += pesos[i]; const a = Math.max(de, Math.min(W - 1, Math.round(W * ac / total) - 1)); for (const id of p.ids) r[id] = [iso(dias[de]), iso(dias[a])]; });
  return r;
}
