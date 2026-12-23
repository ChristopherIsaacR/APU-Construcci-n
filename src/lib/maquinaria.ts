// Costo horario de una máquina: cuánto cuesta cada hora que trabaja de verdad.
// Cargos fijos + consumos + operación — arts. 194 a 206 del Reglamento de la Ley de Obras Públicas y Servicios Relacionados con las Mismas.
export type Energia = "diesel" | "gasolina" | "electrica" | "ninguna";
export type DatosMaq = { modo: "propia" | "rentada";
  valor: number; rescate: number; anios: number; horas_anio: number; interes: number; seguro: number; mantenimiento: number; // valor: nueva, con llantas y piezas; mantenimiento: % de la depreciación
  llantas: number; llantas_horas: number; piezas: number; piezas_horas: number;
  renta_dia: number;
  energia: Energia; hp: number; factor: number; consumo: number; precio_energia: number; // consumo: litros o kWh por hora
  aceite_litros: number; aceite_horas: number; aceite_extra: number; precio_aceite: number; // por cambio, horas entre cambios, lo que se le agrega por hora
  horas_turno: number; operador: string; ayudante: string }; // id del insumo de mano de obra, o vacío
// Punto de partida habitual; el usuario los ajusta a su máquina
export const maqInicial = (): DatosMaq => ({ modo: "propia", valor: 0, rescate: 20, anios: 5, horas_anio: 2000, interes: 0, seguro: 0, mantenimiento: 75,
  llantas: 0, llantas_horas: 0, piezas: 0, piezas_horas: 0, renta_dia: 0, energia: "diesel", hp: 0, factor: 80, consumo: 0, precio_energia: 0,
  aceite_litros: 0, aceite_horas: 0, aceite_extra: 0, precio_aceite: 0, horas_turno: 8, operador: "", ayudante: "" });

export type Persona = { id: string; clave: string; descripcion: string; real: number; sinFsr: boolean }; // real: salario del día × FSR
export type Renglon = { grupo: "Cargos fijos" | "Consumos" | "Operación"; nombre: string; cuenta: string; importe: number };

// Consumo aproximado: litros (o kWh) por hora a partir de la potencia y de qué tan forzada trabaja
const POR_HP = { diesel: 0.1514, gasolina: 0.2271, electrica: 0.7457, ninguna: 0 };
export const consumoEstimado = (d: DatosMaq) => Math.round(d.hp * d.factor / 100 * POR_HP[d.energia] * 100) / 100;
export const esHora = (u: string) => /^(h|hr|hrs|hora|horas)\.?$/.test(u.trim().toLowerCase());

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const f = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 4 }), p = (n: number) => "$" + n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// falta: qué dato impide calcular. Cada renglón se redondea a centavos para que la suma se pueda comprobar a mano.
export function calcularMaq(d: DatosMaq, gente: Persona[]): { renglones: Renglon[]; costo: number; falta?: string; avisos: string[] } {
  const renglones: Renglon[] = [], avisos: string[] = [];
  const pon = (grupo: Renglon["grupo"], nombre: string, cuenta: string, importe: number) => { const v = r2(importe); if (v > 0) renglones.push({ grupo, nombre, cuenta, importe: v }); return v; };
  const no = (falta: string) => ({ renglones: [], costo: 0, falta, avisos: [] });

  if (d.modo === "propia") {
    if (!(d.valor > 0)) return no("Escribe cuánto cuesta la máquina nueva.");
    const vm = d.valor - d.llantas - d.piezas, vr = vm * d.rescate / 100, ve = d.anios * d.horas_anio;
    if (!(vm > 0)) return no("Las llantas y las piezas cuestan igual o más que la máquina completa. Revisa esos precios.");
    if (!(ve > 0)) return no("Escribe cuántos años vas a usar la máquina y cuántas horas trabaja al año.");
    if (d.horas_anio > 8760) return no("Un año solo tiene 8,760 horas. Revisa las horas que trabaja al año.");
    if (d.llantas > 0 && !(d.llantas_horas > 0)) return no("Escribe cuántas horas duran las llantas.");
    if (d.piezas > 0 && !(d.piezas_horas > 0)) return no("Escribe cuántas horas duran las piezas especiales.");
    const dep = pon("Cargos fijos", "Depreciación", `(${p(vm)} − ${p(vr)}) ÷ ${f(ve)} h`, (vm - vr) / ve);
    pon("Cargos fijos", "Inversión", `(${p(vm)} + ${p(vr)}) × ${f(d.interes)} % ÷ (2 × ${f(d.horas_anio)} h)`, (vm + vr) * d.interes / 100 / (2 * d.horas_anio));
    pon("Cargos fijos", "Seguro", `(${p(vm)} + ${p(vr)}) × ${f(d.seguro)} % ÷ (2 × ${f(d.horas_anio)} h)`, (vm + vr) * d.seguro / 100 / (2 * d.horas_anio));
    pon("Cargos fijos", "Mantenimiento", `${f(d.mantenimiento)} % de la depreciación`, dep * d.mantenimiento / 100);
    if (!d.interes) avisos.push("No pusiste tasa de interés. En obra pública se espera que la incluyas.");
  } else {
    if (!(d.renta_dia > 0)) return no("Escribe cuánto pagas de renta por día.");
    if (!(d.horas_turno > 0)) return no("Escribe cuántas horas trabaja la máquina al día.");
    pon("Cargos fijos", "Renta", `${p(d.renta_dia)} ÷ ${f(d.horas_turno)} h`, d.renta_dia / d.horas_turno);
    avisos.push("En obra pública, el reglamento solo acepta la renta para equipo especial que no se fabrica en serie. Para lo demás pide calcularla como propia, aunque la rentes.");
  }
  if (d.horas_turno > 24) return no("Un día solo tiene 24 horas. Revisa las horas que trabaja al día.");

  if (d.energia !== "ninguna") {
    const u = d.energia === "electrica" ? "kWh" : "L", q = { diesel: "Diésel", gasolina: "Gasolina", electrica: "Electricidad" }[d.energia];
    if (d.consumo > 0 !== d.precio_energia > 0) return no(d.consumo > 0 ? `Escribe el precio por ${u === "L" ? "litro" : "kWh"}.` : `Escribe cuántos ${u === "L" ? "litros" : "kWh"} gasta por hora.`);
    if (d.consumo > 0) pon("Consumos", q, `${f(d.consumo)} ${u} × ${p(d.precio_energia)}`, d.consumo * d.precio_energia);
    else avisos.push("No pusiste combustible ni electricidad. Si la máquina no usa, elige «No usa».");
  }
  if (d.aceite_litros > 0 || d.aceite_extra > 0) {
    if (d.aceite_litros > 0 && !(d.aceite_horas > 0)) return no("Escribe cada cuántas horas se le cambia el aceite.");
    if (!(d.precio_aceite > 0)) return no("Escribe el precio del litro de aceite.");
    const porHora = d.aceite_extra + (d.aceite_litros > 0 ? d.aceite_litros / d.aceite_horas : 0);
    pon("Consumos", "Aceite", `${f(porHora)} L × ${p(d.precio_aceite)}`, porHora * d.precio_aceite);
  }
  if (d.modo === "propia") {
    if (d.llantas > 0) pon("Consumos", "Llantas", `${p(d.llantas)} ÷ ${f(d.llantas_horas)} h`, d.llantas / d.llantas_horas);
    if (d.piezas > 0) pon("Consumos", "Piezas especiales", `${p(d.piezas)} ÷ ${f(d.piezas_horas)} h`, d.piezas / d.piezas_horas);
  }

  for (const [nombre, id] of [["Operador", d.operador], ["Ayudante", d.ayudante]]) {
    if (!id) continue;
    const g = gente.find(x => x.id === id);
    if (!g) return no(`El ${nombre.toLowerCase()} que tenía esta máquina ya no está en el catálogo. Elige otro.`);
    if (!(g.real > 0)) return no(`${g.clave} no tiene salario. Ponlo en el catálogo de insumos.`);
    if (!(d.horas_turno > 0)) return no("Escribe cuántas horas trabaja la máquina al día.");
    pon("Operación", nombre, `${g.descripcion}: ${p(g.real)} al día ÷ ${f(d.horas_turno)} h`, g.real / d.horas_turno);
    if (g.sinFsr) avisos.push(`${g.clave} tiene FSR de 1: falta sumarle IMSS y prestaciones. Calcula primero el FSR.`);
  }
  if (!d.operador) avisos.push("No elegiste operador. Déjalo así solo si ya lo cobras en la matriz o va incluido en la renta.");
  const costo = r2(renglones.reduce((s, x) => s + x.importe, 0));
  return costo > 0 ? { renglones, costo, avisos } : no("El costo sale en $0. Revisa los datos.");
}
