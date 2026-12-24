// Indirectos: los gastos generales de la empresa y de la obra, como porcentaje del costo directo
// (arts. 211 a 213 del Reglamento de la Ley de Obras Públicas y Servicios Relacionados con las Mismas).
//   Oficina central: gastos de un año ÷ costo directo de todas las obras de ese año.
//   Oficina de campo: gastos de esta obra ÷ costo directo de esta obra.
export const CENTRAL = [ // por mes
  ["sueldos", "Sueldos de dirección y administración", "Con prestaciones, IMSS e Infonavit."],
  ["honorarios", "Contador, abogado y asesores", ""],
  ["renta", "Renta y mantenimiento de oficina y bodega", ""],
  ["servicios", "Luz, agua, teléfono e internet", ""],
  ["papeleria", "Papelería, copias y cómputo", ""],
  ["vehiculos", "Vehículos y gasolina", "Los de la oficina, no los de obra."],
  ["otros", "Seguros, capacitación, licitaciones y otros", ""],
] as const;
export const CAMPO = [ // por mes de obra
  ["residente", "Residente o superintendente", "Con prestaciones, IMSS e Infonavit."],
  ["apoyo", "Almacenista, velador y administrativo", "Con prestaciones, IMSS e Infonavit."],
  ["renta", "Renta de oficina, bodega y baños móviles", ""],
  ["vehiculos", "Vehículos, gasolina y viáticos", ""],
  ["servicios", "Luz, agua, teléfono y papelería", ""],
] as const;
export const UNICOS = [ // una sola vez en la obra
  ["instalaciones", "Campamento, bodega y letreros", ""],
  ["fletes", "Traslado de maquinaria y equipo", ""],
  ["fianzas", "Fianzas y seguros", ""],
  ["laboratorio", "Laboratorio y estudios", ""],
  ["otros", "Limpieza, señalización, imprevistos y otros", ""],
] as const;

type Montos<T extends readonly (readonly [string, string, string])[]> = Record<T[number][0], number>;
export type DatosIndirectos = { central: Montos<typeof CENTRAL>; cd_anual: number; meses: number; campo: Montos<typeof CAMPO>; unicos: Montos<typeof UNICOS> };
export type MatrizInd = { apu_id: string; clave: string; descripcion: string; pct: number; costo: number; importe: number; otros: string[] }; // costo: directo por unidad; importe: en toda la obra

const ceros = <T extends readonly (readonly [string, string, string])[]>(l: T) => Object.fromEntries(l.map(([k]) => [k, 0])) as Montos<T>;
export const datosVacios = (): DatosIndirectos => ({ central: ceros(CENTRAL), cd_anual: 0, meses: 1, campo: ceros(CAMPO), unicos: ceros(UNICOS) });

const suma = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
export function calcularIndirectos(d: DatosIndirectos, cdObra: number) {
  const centralAnual = suma(d.central) * 12, campoMensual = suma(d.campo) * d.meses, campoTotal = campoMensual + suma(d.unicos);
  const pctCentral = centralAnual ? (d.cd_anual > 0 ? centralAnual / d.cd_anual * 100 : NaN) : 0;
  const pctCampo = campoTotal ? (cdObra > 0 ? campoTotal / cdObra * 100 : NaN) : 0;
  const pct = Math.round((pctCentral + pctCampo) * 1000) / 1000; // la base guarda 3 decimales
  return { centralAnual, campoMensual, campoTotal, pctCentral, pctCampo, pct };
}
