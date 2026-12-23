// Estimaciones: lo que se cobra conforme avanza la obra, con los precios del presupuesto entregado.
// El anticipo se descuenta en la misma proporción en que se dio y al terminar se liquida lo que falte (art. 143 del Reglamento de la LOPSRM).
import type { Concepto } from "./presupuesto";
import type { Generadores } from "./generadores";
import { dia, fechaOk, habil, type DatosPrograma } from "./programa";

export type Retencion = { nombre: string; tipo: "pct" | "monto"; valor: number }; // pct: sobre lo ejecutado en la estimación, sin IVA
export type Condiciones = { anticipo_pct: number; retenciones: Retencion[] };
export type Estimacion = { id: string; numero: number; de: string; a: string; cantidades: Record<string, number>; generadores: Generadores; condiciones: Condiciones; version: number; pagada_at: string | null };

export type FilaEst = Concepto & { anterior: number; actual: number; acumulada: number; falta: number; importeActual: number; importeAcumulado: number };
const r2 = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100, r4 = (n: number) => Math.round(n * 1e4) / 1e4;
type Suma = { importe: number; amortizacion: number; iva: number; retenido: number; neto: number };

// lista: en orden, de la 1 a la última. Cada una depende de las anteriores.
export function calcularEstimaciones(conceptos: Concepto[], ivaPct: number, lista: Pick<Estimacion, "cantidades" | "condiciones">[]) {
  const contrato = r2(conceptos.reduce((s, c) => s + c.importe, 0));
  const cant = new Map<string, number>(), imp = new Map<string, number>();
  const ac: Suma = { importe: 0, amortizacion: 0, iva: 0, retenido: 0, neto: 0 };
  return lista.map(e => {
    const filas = conceptos.map((c): FilaEst => {
      const anterior = cant.get(c.id) ?? 0, actual = r4(e.cantidades[c.id] ?? 0), acumulada = r4(anterior + actual), importeActual = r2(actual * c.pu), importeAcumulado = r2((imp.get(c.id) ?? 0) + importeActual);
      cant.set(c.id, acumulada); imp.set(c.id, importeAcumulado);
      return { ...c, anterior, actual, acumulada, falta: r4(Math.max(0, c.cantidad - acumulada)), importeActual, importeAcumulado };
    });
    const importe = r2(filas.reduce((s, f) => s + f.importeActual, 0)), anticipo = r2(contrato * e.condiciones.anticipo_pct / 100);
    const terminada = filas.every(f => f.falta === 0), pendiente = r2(anticipo - ac.amortizacion);
    const amortizacion = Math.min(importe, pendiente, terminada ? pendiente : r2(r2(ac.importe + importe) * e.condiciones.anticipo_pct / 100 - ac.amortizacion));
    const subtotal = r2(importe - amortizacion), iva = r2(subtotal * ivaPct / 100), total = r2(subtotal + iva);
    const retenciones = e.condiciones.retenciones.map(x => ({ ...x, importe: r2(x.tipo === "pct" ? importe * x.valor / 100 : x.valor) }));
    const retenido = r2(retenciones.reduce((s, x) => s + x.importe, 0)), neto = r2(total - retenido);
    const v: Suma = { importe, amortizacion, iva, retenido, neto };
    for (const k of Object.keys(v) as (keyof Suma)[]) ac[k] = r2(ac[k] + v[k]);
    return { filas, contrato, anticipo, ...v, subtotal, total, retenciones, terminada, excedidos: filas.filter(f => f.acumulada > f.cantidad && f.actual > 0), porAmortizar: r2(anticipo - ac.amortizacion), acumulado: { ...ac }, avance: contrato ? ac.importe / contrato * 100 : 0 };
  });
}
export type ResultadoEst = ReturnType<typeof calcularEstimaciones>[number];

// Qué impide guardarla
export function revisarEstimacion(e: Pick<Estimacion, "de" | "a">, r: ResultadoEst, previa?: Pick<Estimacion, "a">) {
  if (!fechaOk(e.de) || !fechaOk(e.a)) return "Escribe de qué día a qué día va la estimación.";
  if (e.a < e.de) return "El periodo termina antes de empezar. Revisa las fechas.";
  if (previa && e.de <= previa.a) return "El periodo se encima con la estimación anterior. Debe empezar después de que terminó esa.";
  if (!(r.importe > 0)) return "Escribe cuánto se hizo de al menos un concepto.";
  if (r.neto < 0) return "Los descuentos son mayores que lo que se cobra. Revísalos.";
  return null;
}

// Cuánto debía llevar ejecutado la obra a esa fecha, según el programa. null si a algún concepto le falta fecha.
export function programadoAl(conceptos: Concepto[], p: DatosPrograma, fecha: string) {
  const hoy = dia(fecha); let s = 0;
  for (const c of conceptos) {
    const f = p.fechas[c.id]; if (!f) return null;
    const de = dia(f[0]), a = dia(f[1]); let total = 0, hechos = 0;
    for (let n = de; n <= a; n++) if (habil(n, p.semana)) { total++; if (n <= hoy) hechos++; }
    if (!total) { total = a - de + 1; hechos = Math.max(0, Math.min(a, hoy) - de + 1); }
    s += c.importe * hechos / total;
  }
  return r2(s);
}
