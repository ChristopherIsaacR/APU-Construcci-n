"use client";
import { Espera } from "./Espera";
import { useMemo, useRef, useState } from "react";
import { aplicarFsr, deshacerFsr } from "@/app/actions";
import { mxn } from "@/lib/fmt";
import { ANIOS, calcularFsr, revisar, valoresDe, type DatosFsr, type Trabajador, type Zona } from "@/lib/fsr";
import { IconAlert, IconCheck } from "./icons";

type Aviso = { error: string; ayuda?: string };
type Campo = Exclude<keyof DatosFsr, "anio" | "zona">;
const SIN_CONEXION: Aviso = { error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página. Abajo, en «Últimos cálculos aplicados», verás si se alcanzó a guardar." };
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;
const n = (v: number, d = 4) => v.toLocaleString("es-MX", { maximumFractionDigits: d });
const cuantos = (x: number) => `${x} ${x === 1 ? "trabajador" : "trabajadores"}`;
// [campo, título, ayuda, máximo]
const PAGADOS: [Campo, string, string, number][] = [["aguinaldo", "Aguinaldo (días)", "La ley pide 15 como mínimo.", 365], ["vacaciones", "Vacaciones (días)", "12 el primer año, 14 el segundo, 16 el tercero.", 365], ["prima_vacacional", "Prima vacacional (%)", "La ley pide 25 % como mínimo.", 500]];
const DESCANSOS: [Campo, string, string, number][] = [["descanso", "Descanso semanal", "52 si trabajan de lunes a sábado.", 365], ["festivos", "Festivos de ley", "7 en un año normal.", 365], ["costumbre", "Días de costumbre", "Los que tu empresa da: 3 de mayo, Jueves y Viernes Santo…", 365], ["otros", "Lluvia y otros", "Días que pagas y no se puede trabajar.", 365]];
const VALORES: [Campo, string, string, number][] = [["prima_riesgo", "Prima de riesgo de trabajo (%)", "Pídela al contador: cada empresa tiene la suya. 7.58875 es la media de construcción.", 15], ["salario_minimo", "Salario mínimo diario ($)", "De CONASAMI.", 1e5], ["uma", "UMA diaria ($)", "De INEGI. Cambia cada 1 de febrero: actualízala aquí.", 1e5]];
const TODOS = [...VALORES, ...PAGADOS, ...DESCANSOS];

export function CalculadoraFsr({ trabajadores, inicial, bloqueado }: { trabajadores: Trabajador[]; inicial: DatosFsr; bloqueado: boolean }) {
  const [anio, setAnio] = useState(inicial.anio), [zona, setZona] = useState<Zona>(inicial.zona);
  const [t, setT] = useState<Record<Campo, string>>(() => Object.fromEntries(TODOS.map(([k]) => [k, String(inicial[k])])) as Record<Campo, string>);
  const [marcas, setMarcas] = useState<Record<string, boolean>>({}), [ver, setVer] = useState("");
  const [error, setError] = useState<Aviso | null>(null), [listo, setListo] = useState(""), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const toca = () => { setError(null); setListo(""); };
  const cambia = (a: number, z: Zona) => { toca(); const v = valoresDe(a, z); setAnio(a); setZona(z); setT(x => ({ ...x, salario_minimo: String(v.salario_minimo), uma: String(v.uma) })); };

  const malo = TODOS.find(([k, , , max]) => t[k].trim() === "" || !(Number(t[k]) >= 0 && Number(t[k]) <= max) || ((k === "uma" || k === "salario_minimo") && Number(t[k]) === 0));
  const d = useMemo(() => ({ anio, zona, ...Object.fromEntries(TODOS.map(([k]) => [k, Number(t[k])])) }) as DatosFsr, [anio, zona, t]);
  const filas = useMemo(() => (malo ? [] : trabajadores.map(x => ({ ...x, ...revisar(x, d) }))), [trabajadores, d, malo]);
  const validos = filas.flatMap(f => (f.r ? [{ ...f, r: f.r }] : [])), cambian = validos.filter(f => f.r.fsr !== f.fsr), omitidos = filas.filter(f => f.omitir);
  const marcado = (f: { id: string; raro?: boolean }) => marcas[f.id] ?? !f.raro;
  const elegidos = cambian.filter(marcado), detalle = validos.find(f => f.id === ver) ?? validos[0];

  async function aplicar() {
    dlg.current?.close(); setOcupado(true); toca();
    try {
      const x = await aplicarFsr(d, elegidos.map(({ id, precio, fsr }) => ({ id, precio, fsr })));
      if (!x.ok) { setError(x); return; }
      setListo(`Listo: apliqué el FSR a ${cuantos(x.n)}. Las matrices y los presupuestos abiertos ya usan el costo nuevo.`);
    } catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  const campos = (lista: typeof TODOS) => lista.map(([k, titulo, ayuda, max]) => <label key={k} className="text-sm">{titulo}
    <input type="number" min={0} max={max} step="any" className="inp" value={t[k]} onChange={e => { toca(); setT({ ...t, [k]: e.target.value }); }} /><span className="block text-xs text-slate-600 mt-0.5">{ayuda}</span></label>);
  const Paso = ({ q, v, fuerte }: { q: React.ReactNode; v: React.ReactNode; fuerte?: boolean }) => <tr className={fuerte ? "font-bold" : ""}><td className="py-0.5 pr-3">{q}</td><td className="py-0.5 text-right whitespace-nowrap">{v}</td></tr>;

  return <div className="space-y-5">
    <div role="note" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm flex items-start gap-2"><span className="text-amber-700 shrink-0 mt-0.5"><IconAlert /></span>
      <p><b className="text-amber-900">El precio de cada trabajador debe ser su salario diario, sin prestaciones.</b> Si ya es el costo completo, no le apliques el FSR: lo cobrarías dos veces.</p></div>

    <section className="bg-white border border-line rounded-md p-4 space-y-4"><h2 className="font-bold">1. Datos de tu empresa</h2>
      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <label className="text-sm">Año de la obra<select className="inp" value={anio} onChange={e => cambia(Number(e.target.value), zona)}>{[...new Set([...ANIOS, inicial.anio])].map(a => <option key={a}>{a}</option>)}</select></label>
        <label className="text-sm">Zona<select className="inp" value={zona} onChange={e => cambia(anio, e.target.value as Zona)}><option value="general">Resto del país</option><option value="frontera">Frontera norte</option></select></label>
        {campos(VALORES)}</div>
      <fieldset><legend className="text-sm font-medium mb-1">Prestaciones</legend><div className="grid sm:grid-cols-3 gap-3">{campos(PAGADOS)}</div></fieldset>
      <fieldset><legend className="text-sm font-medium mb-1">Días al año que pagas y no se trabajan <span className="font-normal text-slate-600">(las vacaciones ya se cuentan aparte)</span></legend><div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{campos(DESCANSOS)}</div></fieldset>
      {malo && <Fallo e={{ error: `Revisa «${malo[1]}».`, ayuda: "Escribe un número válido para poder calcular." }} />}</section>

    {listo && <p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>{listo} Si fue un error, puedes deshacerlo abajo.</p>}
    {error && <Fallo e={error} />}

    {!malo && <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">2. Revisa cómo quedaría</h2>
      <p className="text-sm">{cambian.length ? <>Va a cambiar el FSR de <b>{elegidos.length}</b> de {cuantos(cambian.length)}. Desmarca los que no quieras.</> : validos.length ? "Todos ya tienen este FSR." : "No hay trabajadores a los que se les pueda calcular."}</p>
      {cambian.length > 0 && <div className="overflow-auto max-h-[28rem] border border-line"><table className="w-full min-w-[46rem] text-sm">
        <thead className="sticky top-0 bg-white"><tr><th className="th pl-2"><span className="sr-only">Aplicar</span></th><th className="th">Clave</th><th className="th">Trabajador</th><th className="th text-right">Salario</th><th className="th text-right">FSR actual</th><th className="th text-right">FSR nuevo</th><th className="th text-right">Costo real por día</th></tr></thead>
        <tbody>{cambian.map(f => <tr key={f.id} className={`align-top ${f.aviso ? "bg-amber-50" : ""} ${marcado(f) ? "" : "text-slate-500"}`}>
          <td className="td pl-2"><input type="checkbox" checked={marcado(f)} onChange={e => setMarcas({ ...marcas, [f.id]: e.target.checked })} aria-label={`Aplicar a ${f.clave}`} /></td>
          <td className="td whitespace-nowrap">{f.clave}</td><td className="td">{f.descripcion}{f.aviso && <div className="text-xs text-amber-900 flex gap-1 mt-0.5"><IconAlert className="shrink-0 w-4 h-4" />{f.aviso}</div>}</td>
          <td className="td text-right">{mxn(f.precio)}</td><td className="td text-right">{f.fsr.toFixed(4)}</td><td className="td text-right font-medium">{f.r.fsr.toFixed(4)}</td><td className="td text-right">{mxn(f.r.real)}</td></tr>)}</tbody></table></div>}
      {omitidos.length > 0 && <details className="text-sm" open={!validos.length}><summary className="cursor-pointer">{omitidos.length === 1 ? "A 1 no se le puede calcular" : `A ${omitidos.length} no se les puede calcular`}</summary>
        <ul className="list-disc pl-5 max-h-48 overflow-y-auto">{omitidos.map(f => <li key={f.id}><b>{f.clave}</b> {f.descripcion}: {f.omitir}</li>)}</ul></details>}
      {cambian.length > 0 && <button type="button" className="btn" disabled={!elegidos.length || ocupado || bloqueado} onClick={() => dlg.current?.showModal()}>{ocupado ? <Espera>Aplicando…</Espera> : `Aplicar FSR a ${cuantos(elegidos.length)}`}</button>}
    </section>}

    {!malo && detalle && <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">El cálculo, paso a paso</h2>
      <label className="block text-sm max-w-md">Trabajador<select className="inp" value={detalle.id} onChange={e => setVer(e.target.value)}>{validos.map(f => <option key={f.id} value={f.id}>{f.clave} — {f.descripcion}</option>)}</select></label>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
        <div className="space-y-4"><table className="w-full"><caption className="text-left font-medium pb-1">Días que pagas al año</caption><tbody>
            <Paso q="Calendario" v="365" /><Paso q="Aguinaldo" v={`+ ${n(d.aguinaldo)}`} /><Paso q="Prima vacacional" v={`+ ${n(detalle.r.primaDias)}`} /><Paso fuerte q="Días pagados (Tp)" v={n(detalle.r.tp)} /></tbody></table>
          <table className="w-full"><caption className="text-left font-medium pb-1">Días que se trabajan</caption><tbody>
            <Paso q="Calendario" v="365" /><Paso q="Vacaciones" v={`− ${n(d.vacaciones)}`} />{DESCANSOS.filter(([k]) => d[k] > 0).map(([k, titulo]) => <Paso key={k} q={titulo} v={`− ${n(d[k])}`} />)}<Paso fuerte q="Días trabajados (Tl)" v={n(detalle.r.tl)} /></tbody></table></div>
        <table className="w-full h-fit"><caption className="text-left font-medium pb-1">Cuotas del patrón, por día</caption><tbody>
          <Paso q="Salario base de cotización" v={mxn(detalle.r.sbc)} />
          {detalle.r.cuotas.filter(c => c.importe > 0).map(c => <Paso key={c.nombre} q={`${c.nombre} (${n(c.pct, 5)} %)`} v={mxn(c.importe)} />)}
          <Paso fuerte q="Total de cuotas" v={mxn(detalle.r.totalCuotas)} /><Paso fuerte q="Cuotas entre salario integrado (Ps)" v={detalle.r.ps.toFixed(5)} /></tbody></table></div>
      <div className="bg-paper p-3 text-sm space-y-1"><p>FSR = Ps × (Tp ÷ Tl) + (Tp ÷ Tl) = {detalle.r.ps.toFixed(5)} × {n(detalle.r.tp / detalle.r.tl, 5)} + {n(detalle.r.tp / detalle.r.tl, 5)} = <b>{detalle.r.fsr.toFixed(4)}</b></p>
        <p>Salario de {mxn(detalle.precio)} × {detalle.r.fsr.toFixed(4)} = <b>{mxn(detalle.r.real)}</b> por día trabajado.</p></div>
      <p className="text-xs text-slate-600">Fórmula del artículo 191 del Reglamento de la Ley de Obras Públicas. Cuotas de la Ley del Seguro Social para {anio}. El impuesto estatal sobre nóminas, la herramienta y el equipo de seguridad no van en el FSR. Antes de usarlo en una licitación, pide a tu contador que revise los datos.</p></section>}

    <dialog ref={dlg} className="dlg" aria-labelledby="confirmar-fsr"><div className="p-5 space-y-4 max-w-md">
      <h2 id="confirmar-fsr" className="font-bold text-lg">¿Aplicar el FSR a {cuantos(elegidos.length)}?</h2>
      <p className="text-sm">Va a cambiar el costo de la mano de obra en todas las matrices y en los presupuestos abiertos. Los marcados como entregados no cambian.</p>
      <p className="text-sm text-slate-600">Los salarios se quedan igual. Puedes deshacerlo después.</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" onClick={aplicar}>Sí, aplicar</button></div></div></dialog>
  </div>;
}

export function DeshacerFsr({ id }: { id: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<Aviso | null>(null);
  async function si() {
    setOcupado(true); setError(null);
    try { const x = await deshacerFsr(id); if (x.ok) dlg.current?.close(); else setError(x); }
    catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  return <><button type="button" className="btn2" onClick={() => { setError(null); dlg.current?.showModal(); }}>Deshacer</button>
    <dialog ref={dlg} className="dlg text-left text-ink" aria-label="Deshacer cálculo del FSR"><div className="p-5 space-y-4 max-w-md">
      <h2 className="font-bold text-lg">¿Regresar los FSR anteriores?</h2>
      <p className="text-sm text-slate-600">Si después cambiaste alguno a mano, ese se queda como lo dejaste.</p>
      {error && <Fallo e={error} />}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" disabled={ocupado} onClick={si}>{ocupado ? <Espera>Deshaciendo…</Espera> : "Sí, deshacer"}</button></div></div></dialog></>;
}
