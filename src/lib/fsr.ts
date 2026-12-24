// Factor de salario real: cuánto cuesta de verdad un día trabajado por cada peso de salario.
// Fsr = Ps × (Tp/Tl) + Tp/Tl — art. 191 del Reglamento de la Ley de Obras Públicas y Servicios Relacionados con las Mismas.
//   Tp = días pagados al año, Tl = días trabajados, Ps = cuotas del patrón (IMSS e Infonavit) como fracción del salario base de cotización.
// Cambia según el salario (la cuota fija pesa más en salarios bajos), por eso se calcula para cada trabajador.

export type Zona = "general" | "frontera";
export type DatosFsr = { anio: number; zona: Zona; salario_minimo: number; uma: number; prima_riesgo: number;
  aguinaldo: number; vacaciones: number; prima_vacacional: number; // días, días y % de los días de vacaciones
  descanso: number; festivos: number; costumbre: number; otros: number }; // días no trabajados pero pagados

// Pesos diarios. Salario mínimo: CONASAMI. UMA: INEGI; cambia cada 1 de febrero, y la de 2027 se publica en enero de 2027.
const VALORES: Record<number, { general: number; frontera: number; uma: number }> = {
  2026: { general: 315.04, frontera: 440.87, uma: 117.31 },
  2027: { general: 348.12, frontera: 462.91, uma: 117.31 },
};
export const ANIOS = Object.keys(VALORES).map(Number);
export const valoresDe = (anio: number, zona: Zona) => { const v = VALORES[anio] ?? VALORES[ANIOS[ANIOS.length - 1]]; return { salario_minimo: v[zona], uma: v.uma }; };
// Un presupuesto hecho en diciembre es para obras del año que sigue
export const anioSugerido = (hoy: Date) => { const a = hoy.getFullYear() + (hoy.getMonth() === 11 ? 1 : 0); return ANIOS.includes(a) ? a : ANIOS[ANIOS.length - 1]; };
// Mínimos de ley: 15 días de aguinaldo, 12 de vacaciones el primer año, 25 % de prima vacacional, un descanso por semana y 7 festivos.
// Riesgo de trabajo: prima media de la clase V, la de construcción (art. 73 LSS). Cada empresa tiene la suya.
export const datosIniciales = (anio: number, zona: Zona = "general"): DatosFsr => ({ anio, zona, ...valoresDe(anio, zona), prima_riesgo: 7.58875,
  aguinaldo: 15, vacaciones: 12, prima_vacacional: 25, descanso: 52, festivos: 7, costumbre: 0, otros: 0 });

// Cesantía y vejez a cargo del patrón, 2023 a 2030 (LSS, art. 168 y segundo transitorio del decreto DOF 16-12-2020)
const CEAV: [hastaUma: number, pct: number[]][] = [
  [1.5, [3.281, 3.413, 3.544, 3.676, 3.807, 3.939, 4.070, 4.202]],
  [2, [3.575, 4.000, 4.426, 4.851, 5.276, 5.701, 6.126, 6.552]],
  [2.5, [3.751, 4.353, 4.954, 5.556, 6.157, 6.759, 7.360, 7.962]],
  [3, [3.869, 4.588, 5.307, 6.026, 6.745, 7.464, 8.183, 8.902]],
  [3.5, [3.953, 4.756, 5.559, 6.361, 7.164, 7.967, 8.770, 9.573]],
  [4, [4.016, 4.882, 5.747, 6.613, 7.479, 8.345, 9.211, 10.077]],
  [Infinity, [4.241, 5.331, 6.422, 7.513, 8.603, 9.694, 10.784, 11.875]],
];
function ceav(sbc: number, d: DatosFsr) {
  if (sbc <= d.salario_minimo) return 3.15;
  const veces = Math.round(sbc / d.uma * 100) / 100; // la tabla va de dos en dos decimales: 2.00, 2.01…
  return CEAV.find(([hasta]) => veces <= hasta)![1][Math.min(7, Math.max(0, d.anio - 2023))];
}

const DIAS = 365;
export type Cuota = { nombre: string; pct: number; base: number; importe: number };
export function calcularFsr(salario: number, d: DatosFsr) {
  const primaDias = d.vacaciones * d.prima_vacacional / 100;
  const tp = DIAS + d.aguinaldo + primaDias, tl = DIAS - d.descanso - d.vacaciones - d.festivos - d.costumbre - d.otros;
  const integrado = salario * tp / DIAS;                                              // con aguinaldo y prima vacacional
  const sbc = Math.min(Math.max(integrado, d.salario_minimo), 25 * d.uma);            // límites del art. 28 LSS
  const c = (nombre: string, pct: number, base = sbc): Cuota => ({ nombre, pct, base, importe: base * pct / 100 });
  const cuotas = [
    c("Riesgo de trabajo", d.prima_riesgo),
    c("Enfermedad: cuota fija, sobre la UMA", 20.4, d.uma),                           // art. 106 y decimonoveno transitorio: 13.9 + 10 × 0.65
    c("Enfermedad: excedente de 3 UMA", 1.1, Math.max(0, sbc - 3 * d.uma)),           // 6 − 10 × 0.49
    c("Enfermedad: prestaciones en dinero", 0.7), c("Enfermedad: gastos médicos de pensionados", 1.05),
    c("Invalidez y vida", 1.75), c("Retiro", 2), c("Cesantía y vejez", ceav(sbc, d)), c("Guarderías", 1), c("Infonavit", 5),
    // Art. 36 LSS: a quien gana el mínimo no se le descuenta; el patrón paga también su parte (0.25 + 0.375 + 0.625 + 1.125)
    ...(salario <= d.salario_minimo ? [c("Cuota del trabajador, por ganar el mínimo", 2.375)] : []),
  ];
  const totalCuotas = cuotas.reduce((s, x) => s + x.importe, 0), ps = integrado > 0 ? totalCuotas / integrado : 0;
  const fsr = tl > 0 && salario > 0 ? Math.round((ps * (tp / tl) + tp / tl) * 1e4) / 1e4 : NaN;
  return { primaDias, tp, tl, integrado, sbc, cuotas, totalCuotas, ps, fsr, real: salario * fsr };
}

export type Trabajador = { id: string; clave: string; descripcion: string; unidad: string; precio: number; fsr: number };
export const esJornada = (u: string) => /^(jor|jorn|jornal|jornada|dia|turno)(es|s)?\.?$/.test(u.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase());
// omitir: no se le puede calcular. raro: sale desmarcado hasta que el usuario lo confirme. aviso: conviene revisarlo.
export function revisar(t: Trabajador, d: DatosFsr) {
  if (!esJornada(t.unidad)) return { omitir: `Su unidad es "${t.unidad}". El FSR se calcula sobre el salario de un día: cambia la unidad a "jor" y el precio al salario diario.` };
  if (!(t.precio > 0)) return { omitir: "No tiene salario." };
  const r = calcularFsr(t.precio, d);
  if (!(r.fsr >= 1 && r.fsr <= 5)) return { omitir: "Con estos datos el factor no es válido. Revisa los días." };
  if (r.integrado > 25 * d.uma) return { r, raro: true, aviso: "Es un salario muy alto. ¿Ya incluye prestaciones o es el pago de varios trabajadores?" };
  if (t.precio < d.salario_minimo) return { r, aviso: `Está por debajo del salario mínimo de ${d.anio}. Revisa el salario.` };
  return { r };
}
