// Arma la hoja de Excel del presupuesto con los mismos renglones y números que la pantalla y el PDF
import type { cargarPresupuesto } from "./presupuesto";
import { crearXlsx, E, type Fila } from "./xlsx";
type Datos = Pick<NonNullable<Awaited<ReturnType<typeof cargarPresupuesto>>>, "proyecto" | "grupos" | "subtotal" | "iva" | "total">;

const COLS = ["No.", "Clave", "Concepto", "Unidad", "Cantidad", "P. unitario", "Importe"], ANCHOS = [11, 14, 58, 9, 12, 15, 17];
// Excel no ajusta solo el alto de las celdas combinadas ni al abrir en el celular: se calcula según el largo del texto
const renglones = (t: string, ancho: number) => t.split("\n").reduce((s, l) => s + Math.max(1, Math.ceil(l.length / ancho)), 0) * 15;

export function presupuestoXlsx({ proyecto: p, grupos: todos, subtotal, iva, total }: Datos, fecha: string) {
  const grupos = todos.filter(g => g.conceptos.length), numerada = todos.some(g => g.id);
  const filas: Fila[] = [{ celdas: [{ v: "Presupuesto", s: E.titulo }], alto: 24 }];
  const agrega = (f: Fila) => filas.push(f); // devuelve el número de fila de Excel
  for (const [k, v] of [["Obra:", p.nombre], ["Cliente:", p.cliente], ["Ubicación:", p.ubicacion], ["Fecha:", fecha]])
    if (v) agrega({ celdas: [{ v: k!, s: E.etiqueta }, { v }], unir: [1, 6], alto: renglones(v, 110) });
  agrega({ celdas: [] });
  const encabezado = agrega({ celdas: COLS.map(v => ({ v, s: E.encabezado })), alto: 20 });

  const subtotales: string[] = [];
  let importes = "";
  grupos.forEach((g, gi) => {
    if (numerada) agrega({ celdas: [{ v: g.id ? String(gi + 1) : "", s: E.partida }, { v: g.nombre.toUpperCase(), s: E.partida }, ...Array(5).fill({ v: "", s: E.partida })], unir: [1, 6] });
    const primera = filas.length + 1;
    g.conceptos.forEach((c, ci) => {
      const n = filas.length + 1;
      agrega({ alto: Math.max(renglones(c.descripcion, 58), renglones(c.clave, 14)), celdas: [
        { v: numerada && g.id ? `${gi + 1}.${ci + 1}` : String(ci + 1), s: E.texto }, { v: c.clave, s: E.texto }, { v: c.descripcion, s: E.texto }, { v: c.unidad, s: E.texto },
        { v: c.cantidad, s: E.cantidad }, { v: c.pu, s: E.dinero }, { v: c.importe, f: `ROUND(E${n}*F${n},2)`, s: E.dinero }] });
    });
    importes = `SUM(G${primera}:G${filas.length})`;
    if (numerada) subtotales.push(`G${agrega({ celdas: [null, null, null, null, null, { v: `Subtotal ${g.nombre}`, s: E.subTexto }, { v: g.subtotal, f: importes, s: E.subDinero }] })}`);
  });

  agrega({ celdas: [] });
  // Con partidas, el subtotal suma los de cada partida
  const fila = (t: string, v: number, f: string, s: number, sd: number) => agrega({ celdas: [null, null, null, null, null, { v: t, s }, { v, f, s: sd }] });
  const s = fila("Subtotal", subtotal, (numerada ? subtotales.join("+") : importes) || "0", E.subTexto, E.subDinero);
  const i = fila(`IVA ${Number(p.iva_pct)}%`, iva, `ROUND(G${s}*${Number(p.iva_pct)}/100,2)`, E.subTexto, E.subDinero);
  fila("Total", total, `G${s}+G${i}`, E.totalTexto, E.totalDinero);
  if (p.notas) {
    agrega({ celdas: [] });
    agrega({ celdas: [{ v: "Notas y condiciones", s: E.etiqueta }] });
    for (const l of p.notas.split(/\r?\n/)) agrega({ celdas: [{ v: l }], unir: [0, 6], alto: renglones(l, 120) });
  }
  return crearXlsx({ hoja: "Presupuesto", anchos: ANCHOS, filas, encabezado });
}
