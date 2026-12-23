import type { calcularPrograma } from "@/lib/programa";
import { corta } from "@/lib/programa";

const POR_HOJA = 7; // periodos que caben a lo ancho; los demás van en otra tabla
// Tablas del programa para imprimir: cada celda sombreada es parte de la barra y lleva lo que se ejecuta en ese periodo
export function HojaPrograma({ p, color, dinero, cantidad }: { p: ReturnType<typeof calcularPrograma>; color: string; dinero: (n: number) => string; cantidad: (n: number) => string }) {
  const bloques = Array.from({ length: Math.ceil(p.periodos.length / POR_HOJA) }, (_, i) => i * POR_HOJA);
  const c = "px-1 py-0.5", n = `${c} text-right whitespace-nowrap`, suelto = (v: number) => dinero(v).replace("$", "");
  return <>{p.sinFecha.length > 0 && <p className="mb-2 font-bold text-red-800">Faltan las fechas de {p.sinFecha.length} {p.sinFecha.length === 1 ? "concepto" : "conceptos"}: su importe no está repartido en los periodos.</p>}
    {bloques.map((b, j) => { const ps = p.periodos.slice(b, b + POR_HOJA), k = ps.map((_, i) => b + i);
      const pie = (t: string, v: (i: number) => string, final: string, fuerte = false) => <tr className={`sin-corte ${fuerte ? "font-bold" : ""}`}><td className={`${c} text-right`} colSpan={4}>{t}</td><td className={n}>{final}</td>{k.map(i => <td key={i} className={`${n} border-l border-line`}>{v(i)}</td>)}</tr>;
      return <table key={b} className={`w-full border-collapse text-[9px] ${j ? "mt-6" : ""}`} style={j ? { breakBefore: "page" } : undefined}>
        <thead>{bloques.length > 1 && <tr><td colSpan={5 + ps.length} className={`${c} text-slate-600`}>Periodos {b + 1} a {b + ps.length} de {p.periodos.length}</td></tr>}
          <tr className="uppercase text-slate-600 border-b-2 align-bottom" style={{ borderColor: color }}><th className={`text-left ${c}`}>Clave</th><th className={`text-left ${c}`}>Concepto</th><th className={`text-left ${c}`}>Unidad</th><th className={n}>Cantidad</th><th className={n}>Importe</th>
            {ps.map(x => <th key={x.de} className={`${c} text-center border-l border-line w-[21mm] normal-case`}>{x.nombre}</th>)}</tr></thead>
        <tbody>{p.grupos.flatMap(g => [<tr key={g.id ?? "sin"} className="bg-paper sin-corte font-bold"><td className={`${c} uppercase`} colSpan={4}>{g.nombre}{g.de !== undefined && <span className="font-normal normal-case"> · {corta(g.de)} a {corta(g.a!, true)}</span>}</td><td className={n}>{dinero(g.subtotal)}</td>
            {k.map(i => <td key={i} className={`${n} border-l border-line`}>{g.montos[i] > 0 && suelto(g.montos[i])}</td>)}</tr>,
          ...g.filas.map(f => <tr key={f.id} className="border-b border-line align-top"><td className={`${c} whitespace-nowrap`}>{f.clave}</td><td className={c}><div className="line-clamp-2">{f.descripcion}</div></td><td className={c}>{f.unidad}</td><td className={n}>{cantidad(f.cantidad)}</td><td className={n}>{dinero(f.importe)}</td>
            {ps.map((x, i) => { const activo = f.de !== undefined && f.de <= x.a && f.a! >= x.de; return <td key={x.de} className={`${n} border-l border-line`} style={activo ? { backgroundColor: `color-mix(in srgb, ${color} 22%, white)` } : undefined}>{activo && suelto(f.montos[b + i])}</td>; })}</tr>)])}
          {pie("Total del periodo", i => suelto(p.totales[i]), dinero(p.total), true)}
          {pie("Acumulado", i => suelto(p.acumulado[i]), "")}
          {pie("Avance acumulado", i => `${(p.total ? p.acumulado[i] / p.total * 100 : 0).toFixed(1)} %`, "")}</tbody></table>; })}</>;
}
