"use client";
import { Espera } from "./Espera";
import Link from "@/components/Navegacion";
import { useEffect, useRef, useState } from "react";
import { guardarPrograma } from "@/app/proyectos/[id]/programa/actions";
import { mxn } from "@/lib/fmt";
import type { Membrete } from "@/lib/membretes";
import type { Grupo } from "@/lib/presupuesto";
import { calcularPrograma, corta, dia, habil, iso, proponer, revisarPlazo, type DatosPrograma, type Periodo } from "@/lib/programa";
import { ElegirEmpresa } from "./ElegirEmpresa";
import { IconCheck } from "./icons";

type Aviso = { error: string; ayuda?: string };
const Ojo = ({ children }: { children: React.ReactNode }) => <div className="border-l-4 border-amber-500 bg-amber-50 p-2 text-sm">{children}</div>;
const claves = (f: { clave: string }[]) => `${f.slice(0, 6).map(x => x.clave).join(", ")}${f.length > 6 ? ` y ${f.length - 6} más` : ""}`;
const n = (v: number) => `${v} ${v === 1 ? "concepto" : "conceptos"}`;

export function ProgramaObra({ projectId, grupos, inicial, version: v0, edita, membretes }: { projectId: string; grupos: Grupo[]; inicial: DatosPrograma; version: number; edita: boolean; membretes: Membrete[] }) {
  const [d, setD] = useState(inicial), [version, setVersion] = useState(v0), [sucio, setSucio] = useState(false);
  const [cerradas, setCerradas] = useState<Record<string, boolean>>(() => grupos.reduce((s, g) => s + g.conceptos.length, 0) > 60 ? Object.fromEntries(grupos.map(g => [g.id ?? "sin", true])) : {}); // con muchos conceptos, primero solo las partidas
  const [error, setError] = useState<Aviso | null>(null), [listo, setListo] = useState(false), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { // avisa antes de cerrar con cambios sin guardar
    if (!sucio) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f);
  }, [sucio]);
  const cambia = (x: Partial<DatosPrograma>) => { setD({ ...d, ...x }); setSucio(true); setListo(false); setError(null); };
  const pon = (ids: string[], k: 0 | 1, f: string) => cambia({ fechas: { ...d.fechas, ...Object.fromEntries(ids.map(id => { const x: [string, string] = [...(d.fechas[id] ?? ["", ""])]; x[k] = f; return [id, x]; })) } });

  const p = calcularPrograma(grupos, d), plazo = revisarPlazo(d), tiene = p.periodos.length > 0;
  const descansa = plazo ? [] : [d.inicio, d.fin].map(dia).filter(x => !habil(x, d.semana)); // el plazo empieza o termina en un día que no se trabaja
  const todo = () => { dlg.current?.close(); cambia({ fechas: proponer(grupos, d) }); };
  // Conceptos agregados después: toman las fechas de su partida o, si no tiene, las de la obra
  const completar = () => cambia({ fechas: { ...d.fechas, ...Object.fromEntries(p.grupos.flatMap(g => g.filas.filter(f => p.sinFecha.includes(f)).map(f => [f.id, g.de !== undefined ? [iso(g.de), iso(g.a!)] : [d.inicio, d.fin]] as [string, [string, string]]))) } });

  async function guardar() {
    setOcupado(true); setError(null); setListo(false);
    const vivos = new Set(grupos.flatMap(g => g.conceptos.map(c => c.id))); // quita los borrados y los que siguen sin fecha
    try {
      const x = await guardarPrograma(projectId, { ...d, fechas: Object.fromEntries(Object.entries(d.fechas).filter(([id, f]) => vivos.has(id) && f.some(Boolean))) }, version);
      if (!x.ok) { setError(x); return; }
      setVersion(x.version); setSucio(false); setListo(true);
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y vuelve a presionar Guardar. No cierres la página para no perder las fechas." }); } finally { setOcupado(false); }
  }

  const largo = tiene ? p.a! - p.de! + 1 : 1, cada = Math.ceil(p.periodos.length / 4);
  const barra = (de: number | undefined, a: number | undefined, fuerte: boolean) => de !== undefined && <div className={`absolute top-1/2 -translate-y-1/2 rounded-sm ${fuerte ? "h-2 bg-navy" : "h-3.5 bg-hard"}`} title={`${corta(de, true)} a ${corta(a!, true)}`}
    style={{ left: `${(de - p.de!) / largo * 100}%`, width: `max(3px, ${(a! - de + 1) / largo * 100}%)` }} />;
  const fondo = <div className="absolute inset-0 flex" aria-hidden>{p.periodos.length <= 60 && p.periodos.map(x => <div key={x.de} className="border-l border-line h-full" style={{ width: `${(x.a - x.de + 1) / largo * 100}%` }} />)}</div>;
  const fecha = (ids: string[], k: 0 | 1, v: string, de: string, mal: boolean) => <input type="date" value={v} onChange={e => pon(ids, k, e.target.value)} aria-label={`${k ? "Fin" : "Inicio"} de ${de}`} aria-invalid={mal} className={`inp w-32 !px-1.5 text-sm ${mal ? "border-red-700" : ""}`} />;

  return <div className="space-y-5">
    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">1. Plazo de la obra</h2>
      <div className="grid sm:grid-cols-4 gap-3">
        <label className="text-sm">Empieza<input type="date" className="inp mt-1" value={d.inicio} disabled={!edita} onChange={e => cambia({ inicio: e.target.value })} /></label>
        <label className="text-sm">Termina<input type="date" className="inp mt-1" value={d.fin} disabled={!edita} onChange={e => cambia({ fin: e.target.value })} /></label>
        <label className="text-sm">Se trabaja<select className="inp mt-1" value={d.semana} disabled={!edita} onChange={e => cambia({ semana: Number(e.target.value) as 5 | 6 | 7 })}><option value={5}>Lunes a viernes</option><option value={6}>Lunes a sábado</option><option value={7}>Todos los días</option></select></label>
        <label className="text-sm">Dividir el dinero por<select className="inp mt-1" value={d.periodo} disabled={!edita} onChange={e => cambia({ periodo: e.target.value as Periodo })}><option value="mes">Mes</option><option value="quincena">Quincena</option><option value="semana">Semana</option></select></label></div>
      {edita && <div className="flex flex-wrap items-center gap-3"><button type="button" className={tiene ? "btn2" : "btn"} disabled={!!plazo} onClick={() => Object.values(d.fechas).some(f => f.some(Boolean)) ? dlg.current?.showModal() : todo()}>{tiene ? "Volver a proponer todo" : "Proponer fechas"}</button>
        <p className="text-sm text-slate-600">{plazo ?? (tiene ? "Cambiar el plazo no mueve las fechas de abajo. Para acomodarlas otra vez, usa este botón." : "Acomoda las partidas una tras otra, con más tiempo a las que cuestan más. Es solo un punto de partida: después las ajustas.")}</p></div>}
      {descansa.length > 0 && <Ojo>{descansa.map(x => new Date(x * 864e5).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })).join(" y ")}: ese día no se trabaja, según lo que elegiste. No cuenta para repartir el dinero.</Ojo>}</section>

    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">2. Fechas de cada concepto</h2>
      {p.malas.length > 0 && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-2 text-sm"><b className="text-red-800">Revisa las fechas de {claves(p.malas)}.</b> Falta una, o termina antes de empezar.</div>}
      {tiene && p.sinFecha.length > 0 && <Ojo><b>{n(p.sinFecha.length)} sin fecha: {claves(p.sinFecha)}.</b> Su dinero no aparece en el programa. {edita && !plazo && <button type="button" className="underline" onClick={completar}>Ponerles las de su partida</button>}</Ojo>}
      {p.fuera.length > 0 && <Ojo><b>{claves(p.fuera)}</b> se {p.fuera.length === 1 ? "sale" : "salen"} del plazo de la obra. Ajusta sus fechas o cambia el plazo.</Ojo>}
      {p.descanso.length > 0 && <Ojo><b>{claves(p.descanso)}</b> {p.descanso.length === 1 ? "cae" : "caen"} solo en días de descanso.</Ojo>}
      <div className="overflow-x-auto"><table className="w-full min-w-[52rem] text-sm"><thead><tr><th className="th">Concepto</th><th className="th">Empieza</th><th className="th">Termina</th><th className="th text-right">Importe</th>
          <th className="th w-[32%] !pr-0"><div className="relative h-5 overflow-hidden">{p.periodos.map((x, i) => i % cada === 0 && (p.a! - x.de + 1) / largo > 0.2 && <span key={x.de} className="absolute text-xs font-normal whitespace-nowrap pl-1 border-l border-line" style={{ left: `${(x.de - p.de!) / largo * 100}%` }}>{d.periodo === "mes" ? x.nombre : corta(x.de)}</span>)}</div></th></tr></thead>
        {p.grupos.map(g => { const k = g.id ?? "sin", ids = g.filas.map(f => f.id), f0 = d.fechas[ids[0]] ?? ["", ""], igual = ids.every(id => (d.fechas[id]?.[0] ?? "") === f0[0] && (d.fechas[id]?.[1] ?? "") === f0[1]), mal = igual && p.malas.some(f => f.id === ids[0]); return <tbody key={k}>
          <tr className="bg-paper font-medium"><td className="td pl-2"><button type="button" className="text-left" aria-expanded={!cerradas[k]} onClick={() => setCerradas({ ...cerradas, [k]: !cerradas[k] })}><span aria-hidden className="inline-block w-4">{cerradas[k] ? "▸" : "▾"}</span>{g.nombre} <span className="font-normal text-slate-600">({ids.length})</span></button></td>
            {edita && igual ? <><td className="td">{fecha(ids, 0, f0[0], g.nombre, mal)}</td><td className="td">{fecha(ids, 1, f0[1], g.nombre, mal)}</td></>
              : <td className="td" colSpan={2}>{g.de !== undefined && `${corta(g.de)} a ${corta(g.a!, true)}`}{edita && g.de !== undefined && <button type="button" className="underline font-normal ml-2" title="Pone a todos sus conceptos estas mismas fechas" onClick={() => cambia({ fechas: { ...d.fechas, ...Object.fromEntries(ids.map(id => [id, [iso(g.de!), iso(g.a!)] as [string, string]])) } })}>Igualar todos</button>}</td>}
            <td className="td text-right">{mxn(g.subtotal)}</td><td className="td !pr-0"><div className="relative h-7">{fondo}{barra(g.de, g.a, true)}</div></td></tr>
          {!cerradas[k] && g.filas.map(f => { const [a, b] = d.fechas[f.id] ?? ["", ""], m = p.malas.includes(f); return <tr key={f.id}><td className="td pl-6"><div className="line-clamp-2" title={f.descripcion}><b className="font-medium">{f.clave}</b> {f.descripcion}</div></td>
            {edita ? <><td className="td">{fecha([f.id], 0, a, f.clave, m)}</td><td className="td">{fecha([f.id], 1, b, f.clave, m)}</td></> : <td className="td" colSpan={2}>{f.de !== undefined ? `${corta(f.de)} a ${corta(f.a!, true)}` : "Sin fecha"}</td>}
            <td className="td text-right">{mxn(f.importe)}</td><td className="td !pr-0"><div className="relative h-7">{fondo}{barra(f.de, f.a, false)}</div></td></tr>; })}</tbody>; })}</table></div></section>

    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">3. Dinero por periodo</h2>
      {!tiene ? <p className="text-sm">Pon las fechas para ver cuánto se ejecuta en cada periodo.</p> : <div className="overflow-auto max-h-[28rem]"><table className="w-full text-sm"><thead className="sticky top-0 bg-white"><tr><th className="th">Periodo</th><th className="th text-right">Importe</th><th className="th text-right">Acumulado</th><th className="th text-right">Avance</th><th className="th w-1/3"><span className="sr-only">Gráfica</span></th></tr></thead>
        <tbody>{p.periodos.map((x, i) => { const av = p.total ? p.acumulado[i] / p.total * 100 : 0; return <tr key={x.de}><td className="td whitespace-nowrap">{x.nombre}</td><td className="td text-right">{mxn(p.totales[i])}</td><td className="td text-right">{mxn(p.acumulado[i])}</td><td className="td text-right">{av.toFixed(1)} %</td>
          <td className="td"><div className="h-2.5 bg-paper"><div className="h-full bg-hard" style={{ width: `${Math.min(100, av)}%` }} /></div></td></tr>; })}</tbody></table></div>}
      {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
      {listo && <p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>Programa guardado. Ya puedes descargarlo en PDF.</p>}
      <div className="flex flex-wrap items-center gap-3">{edita && <button type="button" className="btn" disabled={ocupado || !sucio || !!plazo || p.malas.length > 0} onClick={guardar}>{ocupado ? <Espera>Guardando…</Espera> : "Guardar programa"}</button>}
        {sucio ? <span className="text-sm text-slate-600">{plazo ?? (p.malas.length ? "Corrige las fechas marcadas en rojo para poder guardar." : "Tienes cambios sin guardar. Guárdalos para descargar el PDF.")}</span> : version > 0 && tiene && <><ElegirEmpresa href={`/proyectos/${projectId}/programa/imprimir`} texto="Descargar PDF" membretes={membretes} /><Link className="btn2" href={`/proyectos/${projectId}/programa/suministros`}>Ver materiales, mano de obra y maquinaria</Link></>}</div></section>

    <dialog ref={dlg} className="dlg" aria-labelledby="reproponer"><div className="p-5 space-y-4 max-w-md"><h2 id="reproponer" className="font-bold text-lg">¿Cambiar todas las fechas?</h2>
      <p className="text-sm">Se reemplazan las que ya pusiste por una propuesta nueva. No se guarda hasta que presiones Guardar programa.</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" onClick={todo}>Sí, cambiarlas</button></div></div></dialog>
  </div>;
}
