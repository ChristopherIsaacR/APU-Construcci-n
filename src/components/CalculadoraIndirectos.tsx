"use client";
import { Espera } from "./Espera";
import { useRef, useState } from "react";
import { deshacerIndirectos, guardarIndirectos } from "@/app/proyectos/[id]/indirectos/actions";
import { mxn } from "@/lib/fmt";
import { calcularIndirectos, CAMPO, CENTRAL, UNICOS, type DatosIndirectos, type MatrizInd } from "@/lib/indirectos";
import { IconAlert, IconCheck } from "./icons";

type Aviso = { error: string; ayuda?: string };
type Lista = readonly (readonly [string, string, string])[];
const GRUPOS = { central: CENTRAL as Lista, campo: CAMPO as Lista, unicos: UNICOS as Lista };
type Grupo = keyof typeof GRUPOS;
const SIN_CONEXION: Aviso = { error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página para ver si se alcanzó a guardar." };
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;
const Ojo = ({ children }: { children: React.ReactNode }) => <p className="border-l-4 border-amber-500 bg-amber-50 p-2 text-sm">{children}</p>;
const pc = (v: number) => `${v.toLocaleString("es-MX", { maximumFractionDigits: 3 })} %`;
const conceptos = (n: number) => `${n} ${n === 1 ? "concepto" : "conceptos"}`;
const valido = (v: string) => v.trim() === "" || (Number(v) >= 0 && Number(v) <= 1e10); // vacío = 0

export function CalculadoraIndirectos({ projectId, matrices, inicial }: { projectId: string; matrices: MatrizInd[]; inicial: DatosIndirectos }) {
  const [t, setT] = useState<Record<string, string>>(() => ({ cd_anual: inicial.cd_anual ? String(inicial.cd_anual) : "", meses: String(inicial.meses),
    ...Object.fromEntries((Object.keys(GRUPOS) as Grupo[]).flatMap(g => GRUPOS[g].map(([k]) => { const v = (inicial[g] as Record<string, number>)[k]; return [`${g}.${k}`, v ? String(v) : ""]; }))) }));
  const [fuera, setFuera] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<Aviso | null>(null), [listo, setListo] = useState(""), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const pon = (k: string, v: string) => { setError(null); setListo(""); setT(x => ({ ...x, [k]: v })); };

  const malo = Object.entries(t).find(([, v]) => !valido(v))?.[0];
  const lee = (g: Grupo) => Object.fromEntries(GRUPOS[g].map(([k]) => [k, Number(t[`${g}.${k}`])]));
  const d = { central: lee("central"), cd_anual: Number(t.cd_anual), meses: Number(t.meses), campo: lee("campo"), unicos: lee("unicos") } as DatosIndirectos;
  const cd = matrices.reduce((s, m) => s + m.importe, 0), r = calcularIndirectos(d, cd), hayGastos = r.centralAnual + r.campoTotal > 0;
  const sinCosto = matrices.filter(m => !(m.costo > 0)).length;
  // Qué falta para poder aplicarlo
  const falta: Aviso | null = malo ? { error: "Uno de los gastos no es un número válido.", ayuda: "Está marcado en rojo." }
    : Number.isNaN(r.pctCentral) ? { error: "Falta el costo directo de todas tus obras en el año.", ayuda: "Sin ese dato no se puede repartir el gasto de la oficina entre las obras." }
    : Number.isNaN(r.pctCampo) ? { error: "Esta obra todavía no tiene costo directo.", ayuda: "Arma primero el análisis de sus conceptos." }
    : r.pct > 100 ? { error: `Los indirectos salen en ${pc(r.pct)}: más que la obra misma.`, ayuda: "Revisa que los gastos sean por mes y que el costo directo anual esté completo." } : null;
  const cambian = falta ? [] : matrices.filter(m => m.pct !== r.pct), elegidos = cambian.filter(m => !fuera[m.apu_id]);
  const deOtros = [...new Set(elegidos.flatMap(m => m.otros))];
  const antes = matrices.reduce((s, m) => s + m.importe * m.pct / 100, 0), despues = matrices.reduce((s, m) => s + m.importe * (elegidos.includes(m) ? r.pct : m.pct) / 100, 0);

  async function guardar(aplicar: boolean) {
    dlg.current?.close(); setOcupado(true); setError(null); setListo("");
    try {
      const x = await guardarIndirectos(projectId, d, r.pct, aplicar ? elegidos.map(m => ({ id: m.apu_id, antes: m.pct })) : []);
      if (!x.ok) { setError(x); return; }
      setListo(aplicar ? `Listo: puse ${pc(r.pct)} de indirectos en ${conceptos(x.n)}. Si fue un error, puedes deshacerlo abajo.` : "Guardé los gastos. Los precios no cambiaron.");
    } catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  const campo = (k: string, titulo: string, ayuda: string) => <label key={k} className="text-sm flex items-start justify-between gap-3 py-1"><span>{titulo}{ayuda && <span className="block text-xs text-slate-600">{ayuda}</span>}</span>
    <input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={t[k]} onChange={e => pon(k, e.target.value)} aria-invalid={!valido(t[k])} className={`inp w-32 shrink-0 text-right ${valido(t[k]) ? "" : "border-red-700"}`} /></label>;
  const grupo = (g: Grupo) => GRUPOS[g].map(([k, titulo, ayuda]) => campo(`${g}.${k}`, titulo, ayuda));
  const total = (q: string, v: string) => <p className="flex justify-between gap-3 border-t border-navy pt-1 text-sm font-bold"><span>{q}</span><span>{v}</span></p>;

  return <div className="space-y-5">
    <div role="note" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm flex items-start gap-2"><span className="text-amber-700 shrink-0 mt-0.5"><IconAlert /></span>
      <p><b className="text-amber-900">Escribe los gastos sin IVA y no repitas lo que ya está en las matrices.</b> La herramienta menor y el equipo de seguridad ya se cobran ahí, como porcentaje de la mano de obra. Deja vacío lo que no aplique.</p></div>

    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <section className="bg-white border border-line rounded-md p-4 space-y-3"><div><h2 className="font-bold">1. Oficina central</h2><p className="text-sm text-slate-600">Lo que gasta la empresa <b>cada mes</b>, haya o no esta obra. Se reparte entre todas las obras del año.</p></div>
        <div>{grupo("central")}</div>{total("Gasto en un año (12 meses)", mxn(r.centralAnual))}
        {campo("cd_anual", "Costo directo de todas tus obras en un año", "Materiales, mano de obra y maquinaria, sin indirectos ni utilidad. Incluye esta obra.")}
        {d.cd_anual > 0 && d.meses <= 12 && d.cd_anual < cd && <Ojo>Ese costo anual es menor que el de esta obra sola ({mxn(cd)}). Revísalo.</Ojo>}</section>
      <section className="bg-white border border-line rounded-md p-4 space-y-3"><div><h2 className="font-bold">2. Oficina de campo</h2><p className="text-sm text-slate-600">Lo que gastas solo por esta obra.</p></div>
        {campo("meses", "¿Cuántos meses dura la obra?", "Puede llevar decimales: 1.5 es mes y medio.")}
        <div><h3 className="text-sm font-medium">Cada mes</h3>{grupo("campo")}</div>
        <div><h3 className="text-sm font-medium">Una sola vez</h3>{grupo("unicos")}</div>{total("Gasto en toda la obra", mxn(r.campoTotal))}</section></div>

    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">3. Resultado</h2>
      {sinCosto > 0 && <Ojo><b>{sinCosto === 1 ? "1 concepto todavía está en $0." : `${sinCosto} conceptos todavía están en $0.`}</b> El costo directo de la obra está incompleto, así que el porcentaje sale más alto de lo real. Termina sus análisis y vuelve a calcular.</Ojo>}
      {falta ? <Fallo e={falta} /> : !hayGastos ? <p className="text-sm">Escribe tus gastos para ver el porcentaje.</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>
        <tr><td className="td">Oficina central</td><td className="td text-right">{mxn(r.centralAnual)} ÷ {mxn(d.cd_anual)}</td><td className="td text-right">{pc(r.pctCentral)}</td></tr>
        <tr><td className="td">Oficina de campo</td><td className="td text-right">{mxn(r.campoTotal)} ÷ {mxn(cd)}</td><td className="td text-right">{pc(r.pctCampo)}</td></tr>
        <tr className="font-bold text-base"><td className="td">Indirectos</td><td className="td" /><td className="td text-right">{pc(r.pct)}</td></tr></tbody></table></div>}
      {!falta && hayGastos && r.pct > 40 && <Ojo>Es un porcentaje alto. Revisa que los gastos sean por mes, que no estén repetidos y que el costo directo esté completo.</Ojo>}
      {!falta && hayGastos && (!cambian.length ? <p className="text-sm">Todos los conceptos ya tienen {pc(r.pct)} de indirectos.</p> : <>
        <p className="text-sm">Se pone en <b>{elegidos.length}</b> de {conceptos(cambian.length)}. En esta obra cobrarías <b>{mxn(despues)}</b> de indirectos; hoy cobras {mxn(antes)}.</p>
        <div className="overflow-auto max-h-[24rem] border border-line"><table className="w-full min-w-[42rem] text-sm"><thead className="sticky top-0 bg-white"><tr><th className="th pl-2"><span className="sr-only">Aplicar</span></th><th className="th">Matriz</th><th className="th">Concepto</th><th className="th text-right">Costo directo</th><th className="th text-right">Hoy</th><th className="th text-right">Nuevo</th></tr></thead>
          <tbody>{cambian.map(m => <tr key={m.apu_id} className={`align-top ${fuera[m.apu_id] ? "text-slate-500" : ""}`}><td className="td pl-2"><input type="checkbox" checked={!fuera[m.apu_id]} onChange={e => setFuera({ ...fuera, [m.apu_id]: !e.target.checked })} aria-label={`Aplicar a ${m.clave}`} /></td>
            <td className="td whitespace-nowrap">{m.clave}</td><td className="td"><div className="line-clamp-2" title={m.descripcion}>{m.descripcion}</div>{m.otros.length > 0 && <div className="text-xs text-amber-900 flex gap-1 mt-0.5"><IconAlert className="shrink-0 w-4 h-4" />También cambia en: {m.otros.slice(0, 3).join(", ")}{m.otros.length > 3 && ` y ${m.otros.length - 3} más`}</div>}</td>
            <td className="td text-right">{mxn(m.costo)}</td><td className="td text-right whitespace-nowrap">{pc(m.pct)}</td><td className="td text-right whitespace-nowrap font-medium">{pc(r.pct)}</td></tr>)}</tbody></table></div></>)}
      {listo && <p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>{listo}</p>}
      {error && <Fallo e={error} />}
      {hayGastos && <div className="flex flex-wrap gap-2">{cambian.length > 0 && <button type="button" className="btn" disabled={ocupado || !elegidos.length} onClick={() => dlg.current?.showModal()}>{ocupado ? <Espera>Guardando…</Espera> : `Poner ${pc(r.pct)} en ${conceptos(elegidos.length)}`}</button>}
        <button type="button" className="btn2" disabled={ocupado || !!malo} onClick={() => guardar(false)}>Solo guardar los gastos</button></div>}
    </section>

    <dialog ref={dlg} className="dlg" aria-labelledby="confirmar-ind"><div className="p-5 space-y-4 max-w-md">
      <h2 id="confirmar-ind" className="font-bold text-lg">¿Poner {pc(r.pct)} de indirectos en {conceptos(elegidos.length)}?</h2>
      <p className="text-sm">Cambia su precio unitario y el total de este presupuesto. Los insumos y la utilidad se quedan igual.</p>
      {deOtros.length > 0 && <Ojo>Algunas matrices se comparten, así que también cambiarán estos presupuestos: <b>{deOtros.slice(0, 5).join(", ")}{deOtros.length > 5 && ` y ${deOtros.length - 5} más`}</b>.</Ojo>}
      <p className="text-sm text-slate-600">Puedes deshacerlo después.</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" onClick={() => guardar(true)}>Sí, aplicar</button></div></div></dialog>
  </div>;
}

export function DeshacerIndirectos({ id }: { id: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<Aviso | null>(null);
  async function si() {
    setOcupado(true); setError(null);
    try { const x = await deshacerIndirectos(id); if (x.ok) dlg.current?.close(); else setError(x); }
    catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  return <><button type="button" className="btn2" onClick={() => { setError(null); dlg.current?.showModal(); }}>Deshacer</button>
    <dialog ref={dlg} className="dlg text-left text-ink" aria-label="Deshacer indirectos"><div className="p-5 space-y-4 max-w-md">
      <h2 className="font-bold text-lg">¿Regresar los indirectos anteriores?</h2>
      <p className="text-sm text-slate-600">Los gastos que capturaste no se borran. Si después cambiaste el porcentaje de una matriz a mano, ese se queda como lo dejaste.</p>
      {error && <Fallo e={error} />}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" disabled={ocupado} onClick={si}>{ocupado ? <Espera>Deshaciendo…</Espera> : "Sí, deshacer"}</button></div></div></dialog></>;
}
