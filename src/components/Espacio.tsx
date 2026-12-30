"use client";
// Área de trabajo del presupuesto: cinta de opciones, explorador de vistas, hoja y desglose
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { actualizarConcepto, agregarConcepto } from "@/app/actions";
import { mxn } from "@/lib/fmt";
import type { Grupo } from "@/lib/presupuesto";

type Linea = { id: string; clave: string; descripcion: string; unidad: string; grupo?: string; cantidad: number; precio: number };
type Props = { id: string; nombre: string; grupos: Grupo[]; subtotal: number; iva: number; total: number; edita: boolean; entregado: boolean; sel?: string;
  apus: { id: string; clave: string; descripcion: string; unidad: string }[]; desglose: { lineas: Linea[]; herr: number; seg: number; cd: number; pu: number } | null };

const TIPOS = [["", "Todos"], ["material", "Materiales"], ["mano_obra", "Mano de obra"], ["herramienta", "Herramienta"], ["maquinaria", "Equipo"], ["basico", "Auxiliares"], ["subcontrato", "Subcontratos"]];
const th = "border border-line bg-paper px-2 py-1 font-medium text-left", td = "border border-line px-2 py-0.5 align-top", num = td + " text-right whitespace-nowrap";

export function Espacio(p: Props) {
  const router = useRouter(), base = `/proyectos/${p.id}`;
  const [cinta, setCinta] = useState("Principal"), [tipo, setTipo] = useState(""), [cerradas, setCerradas] = useState<string[]>([]), [q, setQ] = useState(""), [partida, setPartida] = useState("");
  const [cargando, cargar] = useTransition();
  const buscador = useRef<HTMLDialogElement>(null);
  const visibles = p.grupos.filter(g => !cerradas.includes(g.id ?? "")).flatMap(g => g.conceptos);
  const actual = p.grupos.flatMap(g => g.conceptos).find(c => c.id === p.sel);
  const elegir = (c: string) => cargar(() => router.replace(`${base}/hoja?c=${c}`, { scroll: false }));
  const abrir = () => { setPartida(actual?.partida_id ?? ""); buscador.current?.showModal(); };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "F5" && p.edita) { e.preventDefault(); abrir(); }
      if ((e.target as HTMLElement).closest("input,select,dialog") || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const c = visibles[visibles.findIndex(x => x.id === p.sel) + (e.key === "ArrowDown" ? 1 : -1)];
      if (c) elegir(c.id);
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });

  const boton = (texto: string, href: string) => <Link key={texto} href={href} className="btn2 text-xs">{texto}</Link>;
  const accion = (texto: string, al: () => void, no = false) => <button key={texto} className="btn2 text-xs disabled:opacity-40" onClick={al} disabled={no}>{texto}</button>;
  const cintas: Record<string, React.ReactNode> = {
    Proyecto: [boton("Abrir otra obra", "/proyectos"), boton("Importar", "/proyectos/importar"), boton("Datos de la obra", `${base}?editar=1`)],
    Principal: [accion("Agregar concepto (F5)", abrir, !p.edita), actual ? boton("Ver matriz", `/apus/${actual.apu_id}`) : null, accion("Contraer todo", () => setCerradas(p.grupos.map(g => g.id ?? ""))), accion("Expandir todo", () => setCerradas([])), boton("Partidas y entrega", base)],
    Herramientas: [boton("Indirectos", `${base}/indirectos`), boton("Explosión de insumos", `${base}/explosion`)],
    Informes: [boton("Presupuesto PDF", `${base}/imprimir`), <a key="x" href={`${base}/excel`} className="btn2 text-xs">Presupuesto Excel</a>],
  };
  const vistas = [["Hoja de presupuesto", `${base}/hoja`], ["Catálogo de insumos", "/insumos"], ["Matrices", "/apus"], ["Explosión de insumos", `${base}/explosion`], ["Programa de obra", `${base}/programa`], ["Estimaciones", `${base}/estimaciones`], ["Proveedores", "/proveedores"]];
  const lineas = p.desglose?.lineas.filter(l => !tipo || l.grupo === tipo) ?? [];
  const importe = (g: string) => (p.desglose?.lineas ?? []).filter(l => !g || l.grupo === g).reduce((s, l) => s + l.cantidad * l.precio, 0) + (g === "" || g === "herramienta" ? (p.desglose?.herr ?? 0) + (p.desglose?.seg ?? 0) : 0);
  const t = q.toLowerCase(), hallados = p.apus.filter(a => `${a.clave} ${a.descripcion}`.toLowerCase().includes(t)).slice(0, 50);

  return <div className="fixed inset-0 z-50 flex flex-col bg-white text-[13px]">
    <div className="bg-ink text-white px-3 py-1 flex justify-between gap-3 border-b-4 border-hard"><span className="truncate">{p.nombre}{p.entregado && " (entregado, solo lectura)"}</span><Link href="/proyectos" className="underline">Cerrar obra</Link></div>
    <div role="tablist" className="flex bg-paper border-b border-line">{Object.keys(cintas).map(k => <button key={k} role="tab" aria-selected={k === cinta} onClick={() => setCinta(k)} className={`px-4 py-1 ${k === cinta ? "bg-white font-medium" : ""}`}>{k}</button>)}</div>
    <div className="flex gap-1 overflow-x-auto whitespace-nowrap p-1.5 border-b border-line">{cintas[cinta]}</div>
    <div className="flex flex-1 min-h-0">
      <nav aria-label="Explorador de vistas" className="hidden md:block w-48 shrink-0 border-r border-line bg-paper overflow-auto">
        <div className="px-2 py-1 font-medium border-b border-line">Explorador de vistas</div>
        {vistas.map(([n, h], i) => <Link key={n} href={h} className={`block px-3 py-1 hover:bg-white ${i === 0 ? "bg-white font-medium" : ""}`}>{n}</Link>)}
      </nav>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex-[3] overflow-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead className="sticky top-0"><tr>{["Nivel", "Clave", "Descripción", "Unidad", "Cantidad", "Precio unitario", "Total"].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              <tr className="font-bold bg-paper"><td className={td}>0</td><td className={td} /><td className={td} colSpan={4}>{p.nombre}</td><td className={num}>{mxn(p.subtotal)}</td></tr>
              {p.grupos.map((g, i) => { const k = g.id ?? "", cerrada = cerradas.includes(k); return [
                <tr key={"g" + k} className="font-medium bg-amber-50"><td className={td}><button aria-expanded={!cerrada} aria-label={`Partida ${g.nombre}`} onClick={() => setCerradas(cerrada ? cerradas.filter(x => x !== k) : [...cerradas, k])}>{cerrada ? "▸" : "▾"} {i + 1}</button></td><td className={td} /><td className={td} colSpan={4}>{g.nombre}</td><td className={num}>{mxn(g.subtotal)}</td></tr>,
                ...(cerrada ? [] : g.conceptos.map((c, j) => <tr key={c.id} onClick={() => c.id !== p.sel && elegir(c.id)} aria-selected={c.id === p.sel} className={`cursor-pointer ${c.id === p.sel ? "bg-sky-100" : "hover:bg-paper"}`}>
                  <td className={td + " pl-6"}>{i + 1}.{j + 1}</td><td className={td}><Link href={`/apus/${c.apu_id}`} className="underline">{c.clave}</Link></td><td className={td}>{c.descripcion}</td><td className={td}>{c.unidad}</td>
                  <td className={num}>{p.edita ? <form action={actualizarConcepto}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="project_id" value={p.id} />
                    <input key={c.cantidad} name="cantidad" type="number" step="0.0001" min="0" required defaultValue={c.cantidad} aria-label={`Cantidad de ${c.clave}`} className="w-24 text-right bg-transparent" onBlur={e => { if (Number(e.target.value) !== c.cantidad) e.target.form?.requestSubmit(); }} /></form> : c.cantidad}</td>
                  <td className={num}>{mxn(c.pu)}</td><td className={num}>{mxn(c.importe)}</td></tr>))]; })}
            </tbody>
          </table>
        </div>
        <section aria-label="Desglose de la matriz" aria-busy={cargando} className={`flex-[2] flex flex-col min-h-0 border-t-4 border-line ${cargando ? "opacity-50" : ""}`}>
          <div className="flex overflow-x-auto bg-paper border-b border-line shrink-0">{TIPOS.map(([k, n]) => <button key={k} aria-pressed={k === tipo} onClick={() => setTipo(k)} className={`px-3 py-1 text-left whitespace-nowrap border-r border-line ${k === tipo ? "bg-white font-medium" : ""}`}>{n}<span className="block text-xs text-slate-600">{mxn(importe(k))}</span></button>)}</div>
          <div className="overflow-auto">
            {p.desglose ? <table className="w-full min-w-[640px] border-collapse"><thead className="sticky top-0"><tr>{["Clave", "Descripción", "Unidad", "Cantidad", "Costo unitario", "Total"].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>{lineas.map(l => <tr key={l.id}><td className={td}>{l.clave}</td><td className={td}>{l.descripcion}</td><td className={td}>{l.unidad}</td><td className={num}>{l.cantidad}</td><td className={num}>{mxn(l.precio)}</td><td className={num}>{mxn(l.cantidad * l.precio)}</td></tr>)}
                {(!tipo || tipo === "herramienta") && [["Herramienta menor", p.desglose.herr], ["Equipo de seguridad", p.desglose.seg]].map(([n, v]) => Number(v) > 0 && <tr key={n}><td className={td} /><td className={td} colSpan={4}>{n}</td><td className={num}>{mxn(Number(v))}</td></tr>)}
              </tbody></table>
              : <p className="p-3">{p.entregado ? "Para ver o cambiar el desglose, reabre el presupuesto." : "Agrega un concepto con F5 para ver su matriz."}</p>}
          </div>
        </section>
      </div>
    </div>
    <div className="flex flex-wrap gap-x-5 px-3 py-1 bg-paper border-t border-line">{p.desglose && <span>Costo directo: {mxn(p.desglose.cd)}. Precio unitario: {mxn(p.desglose.pu)}</span>}<span className="ml-auto">Subtotal {mxn(p.subtotal)}</span><span>IVA {mxn(p.iva)}</span><b>Total {mxn(p.total)}</b></div>
    <dialog ref={buscador} className="dlg w-[min(720px,95vw)]"><div className="p-3 space-y-2">
      <div className="flex gap-2"><input className="inp" placeholder="Buscar por clave o descripción" aria-label="Buscar matriz" value={q} onChange={e => setQ(e.target.value)} />
        <select className="inp !w-48" aria-label="Partida destino" value={partida} onChange={e => setPartida(e.target.value)}><option value="">Sin partida</option>{p.grupos.map(g => g.id && <option key={g.id} value={g.id}>{g.nombre}</option>)}</select>
        <button className="btn2" onClick={() => buscador.current?.close()}>Cerrar</button></div>
      <div className="max-h-[50vh] overflow-auto">{hallados.map(a => <form key={a.id} action={agregarConcepto} onSubmit={() => buscador.current?.close()} className="flex items-center gap-2 border-b border-line py-1">
        <input type="hidden" name="project_id" value={p.id} /><input type="hidden" name="apu_id" value={a.id} /><input type="hidden" name="partida_id" value={partida} />
        <span className="flex-1"><b>{a.clave}</b> {a.descripcion} ({a.unidad})</span><input name="cantidad" type="number" step="0.0001" min="0" required placeholder="Cantidad" aria-label={`Cantidad de ${a.clave}`} className="inp !w-28" /><button className="btn">Agregar</button></form>)}
        {!hallados.length && <p>No hay matrices con ese texto. Créala en el catálogo de matrices.</p>}</div>
    </div></dialog>
  </div>;
}
