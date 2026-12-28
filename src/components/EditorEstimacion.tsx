"use client";
import { Espera } from "./Espera";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { guardarEstimacion } from "@/app/proyectos/[id]/estimaciones/actions";
import { mxn } from "@/lib/fmt";
import type { Membrete } from "@/lib/membretes";
import type { Concepto, Grupo } from "@/lib/presupuesto";
import { calcularEstimaciones, revisarEstimacion, type Estimacion, type Retencion } from "@/lib/estimaciones";
import { Medidas, aTexto, leerMedidas, type RenglonTxt } from "./Medidas";
import { ElegirEmpresa } from "./ElegirEmpresa";
import { IconCheck, IconPlus, IconX } from "./icons";

const n4 = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: 4 });
const malo = (v: string, tope = 1e10) => v.trim() !== "" && !(Number(v) >= 0 && Number(v) <= tope);
type Desc = { nombre: string; tipo: Retencion["tipo"]; valor: string };
const SUGERIDOS: [string, Desc][] = [["Fondo de garantía", { nombre: "Fondo de garantía", tipo: "pct", valor: "5" }], ["Inspección, 5 al millar", { nombre: "Inspección y vigilancia (5 al millar)", tipo: "pct", valor: "0.5" }], ["Otro descuento", { nombre: "", tipo: "monto", valor: "" }]];

export function EditorEstimacion(p: { projectId: string; numero: number; grupos: Grupo[]; conceptos: Concepto[]; iva: number; previas: Estimacion[]; inicial: Pick<Estimacion, "de" | "a" | "cantidades" | "generadores" | "condiciones" | "version">; edita: boolean; motivo: string; membretes: Membrete[]; recienGuardada: boolean }) {
  // Se queda con lo que había al abrir: al guardar una nueva, la página se refresca y ya la traería como anterior
  const [{ numero, previas, grupos, conceptos, iva, projectId, edita }] = useState(p);
  const router = useRouter();
  const [de, setDe] = useState(p.inicial.de), [a, setA] = useState(p.inicial.a), [version, setVersion] = useState(p.inicial.version);
  const [cant, setCant] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(p.inicial.cantidades).map(([k, v]) => [k, String(v)])));
  const [gen, setGen] = useState<Record<string, RenglonTxt[]>>(() => Object.fromEntries(Object.entries(p.inicial.generadores).map(([k, v]) => [k, v.map(aTexto)])));
  const dlg = useRef<HTMLDialogElement>(null), [midiendo, setMidiendo] = useState<string | null>(null);
  const [anticipo, setAnticipo] = useState(p.inicial.condiciones.anticipo_pct ? String(p.inicial.condiciones.anticipo_pct) : ""), [desc, setDesc] = useState<Desc[]>(p.inicial.condiciones.retenciones.map(r => ({ ...r, valor: String(r.valor) })));
  const [busca, setBusca] = useState(""), [sucio, setSucio] = useState(false), [listo, setListo] = useState(p.recienGuardada), [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<{ error: string; ayuda?: string } | null>(null);
  useEffect(() => { // avisa antes de cerrar con cambios sin guardar
    if (!sucio) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f);
  }, [sucio]);
  const toca = () => { setSucio(true); setListo(false); setError(null); };
  const ponDesc = (i: number, x: Partial<Desc>) => { toca(); setDesc(desc.map((r, j) => j === i ? { ...r, ...x } : r)); };

  const medidas = Object.entries(gen).map(([k, v]) => [k, leerMedidas(v)] as const).filter(([, m]) => m.renglones.length), conMedidas = new Map(medidas), malMedida = medidas.find(([, m]) => m.error);
  const generadores = Object.fromEntries(medidas.map(([k, m]) => [k, m.renglones]));
  const ponMedidas = (k: string, f: RenglonTxt[]) => { toca(); setGen({ ...gen, [k]: f }); const m = leerMedidas(f); if (m.renglones.length) setCant({ ...cant, [k]: String(Math.max(0, m.total)) }); }; // sin renglones se queda la última cantidad, para escribirla a mano
  const invalido = Object.values(cant).some(v => malo(v)) || malo(anticipo, 100) || desc.some(r => malo(r.valor, r.tipo === "pct" ? 100 : 1e10));
  const num = (v: string | undefined) => { const x = Number(v ?? ""); return x >= 0 ? x : 0; };
  const cantidades = Object.fromEntries(Object.entries(cant).map(([k, v]) => [k, num(v)] as const).filter(([, v]) => v > 0));
  const condiciones = { anticipo_pct: previas.length ? previas[0].condiciones.anticipo_pct : num(anticipo), retenciones: desc.map(r => ({ nombre: r.nombre.trim(), tipo: r.tipo, valor: num(r.valor) })) };
  const r = calcularEstimaciones(conceptos, iva, [...previas, { cantidades, condiciones }])[previas.length], filas = new Map(r.filas.map(f => [f.id, f]));
  const falta = invalido ? "Uno de los números no es válido. Está marcado en rojo." : desc.some(x => !x.nombre.trim()) ? "Escribe el nombre de cada descuento." : malMedida ? `Revisa las medidas de ${filas.get(malMedida[0])?.clave}. ${malMedida[1].error}` : revisarEstimacion({ de, a }, r, previas[previas.length - 1]);
  const sinMedidas = r.filas.filter(f => f.actual > 0 && !conMedidas.has(f.id)).length;
  const q = busca.trim().toLowerCase(), ve = (c: Concepto) => !q || `${c.clave} ${c.descripcion}`.toLowerCase().includes(q);

  async function guardar() {
    setOcupado(true); setError(null);
    try {
      const x = await guardarEstimacion(projectId, { numero, version, de, a, neto: r.neto, cantidades, generadores, condiciones });
      if (!x.ok) { setError(x); return; }
      setSucio(false); setVersion(x.version); setListo(true);
      if (!version) router.replace(`/proyectos/${projectId}/estimaciones/${x.numero}?guardada=1`);
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet. Antes de guardar otra vez, abre la lista de estimaciones en otra pestaña para ver si ya se guardó." }); } finally { setOcupado(false); }
  }
  const linea = (t: string, v: number, clase = "") => <tr key={t} className={clase}><td className="td">{t}</td><td className="td text-right">{v < 0 ? `− ${mxn(-v)}` : mxn(v)}</td></tr>;

  return <div className="space-y-5">
    {!edita && p.motivo && <p className="border-l-4 border-slate-400 bg-white p-3 text-sm">{p.motivo}</p>}
    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">1. Periodo</h2>
      <div className="grid sm:grid-cols-3 gap-3"><label className="text-sm">Desde<input type="date" className="inp mt-1" value={de} disabled={!edita} onChange={e => { toca(); setDe(e.target.value); }} /></label>
        <label className="text-sm">Hasta<input type="date" className="inp mt-1" value={a} disabled={!edita} onChange={e => { toca(); setA(e.target.value); }} /></label>
        {previas.length ? <p className="text-sm">Anticipo<span className="block mt-1 py-1.5 font-medium">{condiciones.anticipo_pct} % <span className="font-normal text-slate-600">(se puso en la estimación 1)</span></span></p>
          : <label className="text-sm">Anticipo que te dieron, en %<input type="number" min={0} max={100} step="any" placeholder="0" className={`inp mt-1 ${malo(anticipo, 100) ? "border-red-700" : ""}`} value={anticipo} disabled={!edita} onChange={e => { toca(); setAnticipo(e.target.value); }} />{edita && <span className="text-xs text-slate-600">Déjalo vacío si no hubo. Se descuenta poco a poco en cada estimación.</span>}</label>}</div></section>

    <section className="bg-white border border-line rounded-md p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold">2. ¿Cuánto se hizo?</h2><p className="text-sm text-slate-600">Solo lo de este periodo, no lo acumulado.{edita && <> Escribe la cantidad, o entra a <b>Medidas</b> para que se calcule con largo, ancho y alto.</>}</p></div>
        {conceptos.length > 20 && <input className="inp max-w-xs" placeholder="Buscar concepto" aria-label="Buscar concepto" value={busca} onChange={e => setBusca(e.target.value)} />}</div>
      <div className="overflow-auto max-h-[36rem]"><table className="w-full min-w-[52rem] text-sm"><thead className="sticky top-0 bg-white z-10"><tr><th className="th">Concepto</th><th className="th text-right">Contratado</th><th className="th text-right">Ya estimado</th><th className="th text-right">Este periodo</th><th className="th text-right">Falta</th><th className="th text-right">Importe</th></tr></thead>
        {grupos.filter(g => g.conceptos.some(ve)).map(g => <tbody key={g.id ?? "sin"}><tr className="bg-paper"><td className="td pl-2 font-medium" colSpan={5}>{g.nombre}</td><td className="td text-right font-medium">{mxn(g.conceptos.reduce((s, c) => s + filas.get(c.id)!.importeActual, 0))}</td></tr>
          {g.conceptos.filter(ve).map(c => { const f = filas.get(c.id)!, mas = f.acumulada > f.cantidad && f.actual > 0, resta = Math.max(0, Math.round((f.cantidad - f.anterior) * 1e4) / 1e4), v = cant[c.id] ?? "", med = conMedidas.get(c.id); return <tr key={c.id} className="align-top"><td className="td pl-2"><div className="line-clamp-2" title={c.descripcion}><b className="font-medium">{c.clave}</b> {c.descripcion}</div></td>
            <td className="td text-right whitespace-nowrap">{n4(c.cantidad)} {c.unidad}</td><td className="td text-right">{n4(f.anterior)}</td>
            <td className="td text-right">{edita && !med ? <div className="flex items-center justify-end gap-1.5">{resta > 0 && f.actual !== resta && <button type="button" className="underline text-xs whitespace-nowrap" title={`Poner ${n4(resta)}, todo lo que falta`} onClick={() => { toca(); setCant({ ...cant, [c.id]: String(resta) }); }}>Todo</button>}
              <input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={v} onChange={e => { toca(); setCant({ ...cant, [c.id]: e.target.value }); }} aria-label={`Cantidad de ${c.clave}`} aria-invalid={malo(v)} className={`inp w-28 text-right ${malo(v) ? "border-red-700" : ""}`} /></div> : <span className={med ? "font-medium" : ""}>{n4(f.actual)}</span>}
              {(edita || med) && <div><button type="button" className="underline text-xs whitespace-nowrap" aria-label={`Medidas de ${c.clave}`} onClick={() => { setMidiendo(c.id); dlg.current?.showModal(); }}>{med ? `Medidas (${med.renglones.length})` : "Medidas"}</button></div>}
              {mas && <div className="text-xs text-amber-900 mt-0.5">{n4(Math.round((f.acumulada - f.cantidad) * 1e4) / 1e4)} más de lo contratado</div>}</td>
            <td className="td text-right">{n4(f.falta)}</td><td className="td text-right whitespace-nowrap">{mxn(f.importeActual)}</td></tr>; })}</tbody>)}</table></div>
      {r.excedidos.length > 0 && <p className="border-l-4 border-amber-500 bg-amber-50 p-2 text-sm"><b>{r.excedidos.length === 1 ? "Un concepto pasa" : `${r.excedidos.length} conceptos pasan`} de lo contratado.</b> Revisa que no sea un error. Si de verdad se hizo de más, el cliente debe autorizarlo antes de que lo cobres.</p>}</section>

    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <section className="bg-white border border-line rounded-md p-4 space-y-3"><div><h2 className="font-bold">3. Descuentos</h2><p className="text-sm text-slate-600">Los que diga tu contrato. El porcentaje se calcula sobre lo ejecutado, sin IVA.</p></div>
        {!desc.length && <p className="text-sm">Sin descuentos.</p>}
        {desc.map((x, i) => <div key={i} className="flex items-center gap-2"><input className="inp text-sm" value={x.nombre} maxLength={80} placeholder="Ej. Multa por atraso" aria-label="Nombre del descuento" disabled={!edita} onChange={e => ponDesc(i, { nombre: e.target.value })} />
          <input type="number" min={0} step="any" placeholder="0" className={`inp w-28 text-right text-sm ${malo(x.valor, x.tipo === "pct" ? 100 : 1e10) ? "border-red-700" : ""}`} value={x.valor} aria-label={`Valor de ${x.nombre || "descuento"}`} disabled={!edita} onChange={e => ponDesc(i, { valor: e.target.value })} />
          <select className="inp w-20 text-sm" value={x.tipo} aria-label="Porcentaje o pesos" disabled={!edita} onChange={e => ponDesc(i, { tipo: e.target.value as Retencion["tipo"] })}><option value="pct">%</option><option value="monto">$</option></select>
          {edita && <button type="button" className="icon-btn" title="Quitar" aria-label={`Quitar ${x.nombre || "descuento"}`} onClick={() => { toca(); setDesc(desc.filter((_, j) => j !== i)); }}><IconX /></button>}</div>)}
        {edita && <div className="flex flex-wrap gap-2">{SUGERIDOS.filter(([, x]) => !x.nombre || !desc.some(y => y.nombre === x.nombre)).map(([t, x]) => <button key={t} type="button" className="btn2 text-sm" onClick={() => { toca(); setDesc([...desc, x]); }}><IconPlus />{t}</button>)}</div>}</section>

      <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">4. A cobrar</h2>
        <table className="w-full text-sm"><tbody>{linea("Ejecutado en el periodo", r.importe)}{r.anticipo > 0 && linea(`Descuento del anticipo (${condiciones.anticipo_pct} %)`, -r.amortizacion)}{r.anticipo > 0 && linea("Subtotal", r.subtotal)}{linea(`IVA ${iva} %`, r.iva)}{linea("Total de la factura", r.total, "font-medium")}
          {r.retenciones.map((x, i) => linea(`${x.nombre || `Descuento ${i + 1}`}${x.tipo === "pct" ? ` (${x.valor} %)` : ""}`, -x.importe))}<tr className="font-bold text-base"><td className="td">Lo que te deben pagar</td><td className="td text-right">{mxn(r.neto)}</td></tr></tbody></table>
        <p className="text-sm text-slate-600">Con esta llevas {mxn(r.acumulado.importe)} ejecutado, el {r.avance.toFixed(1)} % del contrato.{r.anticipo > 0 && ` Faltan ${mxn(r.porAmortizar)} de anticipo por descontar.`}</p>
        {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{error.error}</b>{error.ayuda && <p>{error.ayuda}</p>}</div>}
        {listo && <p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>Estimación guardada. Ya puedes descargarla en PDF.</p>}
        {edita && (sucio || !version) && falta && <p className="text-sm text-amber-900">{falta}</p>}
        <div className="flex flex-wrap gap-2">{edita && <button type="button" className="btn" disabled={ocupado || !sucio || !!falta} onClick={guardar}>{ocupado ? <Espera>Guardando…</Espera> : "Guardar estimación"}</button>}
          {version > 0 && !sucio && <ElegirEmpresa href={`/proyectos/${projectId}/estimaciones/${numero}/imprimir`} texto="Descargar PDF" membretes={p.membretes} />}
          {version > 0 && !sucio && medidas.length > 0 && <ElegirEmpresa href={`/proyectos/${projectId}/estimaciones/${numero}/generadores/imprimir`} texto="Números generadores" membretes={p.membretes} />}</div>
        {version > 0 && !sucio && medidas.length > 0 && sinMedidas > 0 && <p className="text-sm text-slate-600">{sinMedidas === 1 ? "Un concepto no tiene medidas, así que no sale" : `${sinMedidas} conceptos no tienen medidas, así que no salen`} en los números generadores.</p>}</section></div>
    <dialog ref={dlg} className="dlg w-[min(96vw,60rem)]" aria-label="Medidas del concepto" onClose={() => setMidiendo(null)}>{midiendo && <Medidas c={filas.get(midiendo)!} filas={gen[midiendo] ?? []} edita={edita} cambia={f => ponMedidas(midiendo, f)} cierra={() => dlg.current?.close()} />}</dialog>
  </div>;
}
