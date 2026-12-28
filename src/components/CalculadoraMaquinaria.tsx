"use client";
import { Espera } from "./Espera";
import Link from "@/components/Navegacion";
import { useRef, useState } from "react";
import { guardarMaquina } from "@/app/insumos/maquinaria/actions";
import { mxn } from "@/lib/fmt";
import { calcularMaq, consumoEstimado, type DatosMaq, type Energia, type Persona } from "@/lib/maquinaria";
import { IconAlert, IconCheck } from "./icons";

type Aviso = { error: string; ayuda?: string };
type Maquina = { id: string; clave: string; descripcion: string; precio: number };
type Num = { [K in keyof DatosMaq]: DatosMaq[K] extends number ? K : never }[keyof DatosMaq];
const NUMS: Num[] = ["valor", "rescate", "anios", "horas_anio", "interes", "seguro", "mantenimiento", "llantas", "llantas_horas", "piezas", "piezas_horas", "renta_dia", "hp", "factor", "consumo", "precio_energia", "aceite_litros", "aceite_horas", "aceite_extra", "precio_aceite", "horas_turno"];
const TOPE: Partial<Record<Num, number>> = { rescate: 99, interes: 100, seguro: 100, factor: 100, anios: 100, horas_anio: 8760, horas_turno: 24, mantenimiento: 1000 };
const ENERGIAS: [Energia, string][] = [["diesel", "Diésel"], ["gasolina", "Gasolina"], ["electrica", "Electricidad"], ["ninguna", "No usa"]];
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;
const Ojo = ({ children }: { children: React.ReactNode }) => <p className="border-l-4 border-amber-500 bg-amber-50 p-2 text-sm">{children}</p>;

export function CalculadoraMaquinaria({ maquina, inicial, gente, usos, claveSugerida }: { maquina: Maquina | null; inicial: DatosMaq; gente: Persona[]; usos: string[]; claveSugerida: string }) {
  const [maq, setMaq] = useState(maquina); // al crear una nueva, pasa a ser la máquina abierta
  const [clave, setClave] = useState(maquina?.clave ?? claveSugerida), [nombre, setNombre] = useState(maquina?.descripcion ?? "");
  const [op, setOp] = useState({ modo: inicial.modo, energia: inicial.energia, operador: inicial.operador, ayudante: inicial.ayudante });
  const [t, setT] = useState(() => Object.fromEntries(NUMS.map(k => [k, inicial[k] ? String(inicial[k]) : ""])) as Record<Num, string>);
  const [error, setError] = useState<Aviso | null>(null), [listo, setListo] = useState(""), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const limpia = () => { setError(null); setListo(""); };
  const elige = (x: Partial<typeof op>) => { limpia(); setOp({ ...op, ...x }); };
  const mal = (k: Num) => t[k].trim() !== "" && !(Number(t[k]) >= 0 && Number(t[k]) <= (TOPE[k] ?? 1e10));

  const d = { ...op, ...Object.fromEntries(NUMS.map(k => [k, Number(t[k])])) } as DatosMaq;
  const propia = d.modo === "propia", malo = NUMS.some(mal);
  const r = malo ? { renglones: [], costo: 0, avisos: [], falta: "Uno de los números no es válido. Está marcado en rojo." } : calcularMaq(d, gente);
  const falta = r.falta ?? (!nombre.trim() ? "Escribe el nombre de la máquina." : !clave.trim() ? "Escribe la clave." : undefined);
  const cambia = !!maq && maq.precio !== r.costo, u = d.energia === "electrica" ? "kWh" : "litros", estimado = malo ? 0 : consumoEstimado(d);

  async function guardar() {
    dlg.current?.close(); setOcupado(true); limpia();
    try {
      const x = await guardarMaquina({ id: maq?.id ?? null, clave, descripcion: nombre, datos: d, costo: r.costo, antes: maq?.precio ?? 0 });
      if (!x.ok) { setError(x); return; }
      setListo(!maq ? `Listo: ${clave.trim()} ya está en tu catálogo a ${mxn(r.costo)} por hora.` : cambia ? `Listo: ${maq.clave} ahora cuesta ${mxn(r.costo)} por hora.` : "Guardé los datos. El precio no cambió.");
      setMaq({ id: x.id, clave: clave.trim(), descripcion: nombre.trim(), precio: r.costo });
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página para ver si se alcanzó a guardar." }); } finally { setOcupado(false); }
  }
  const campo = (k: Num, titulo: string, ayuda = "") => <label key={k} className="text-sm flex items-start justify-between gap-3 py-1"><span>{titulo}{ayuda && <span className="block text-xs text-slate-600">{ayuda}</span>}</span>
    <input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={t[k]} onChange={e => { limpia(); setT({ ...t, [k]: e.target.value }); }} aria-invalid={mal(k)} className={`inp w-32 shrink-0 text-right ${mal(k) ? "border-red-700" : ""}`} /></label>;
  const persona = (k: "operador" | "ayudante", titulo: string) => <label className="text-sm block">{titulo}<select className="inp mt-1" value={gente.some(g => g.id === op[k]) ? op[k] : ""} onChange={e => elige({ [k]: e.target.value })}>
    <option value="">{k === "operador" ? "Sin operador" : "Sin ayudante"}</option>{gente.map(g => <option key={g.id} value={g.id}>{g.clave} · {g.descripcion} ({mxn(g.real)} al día)</option>)}</select></label>;

  return <div className="space-y-5">
    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="font-bold">{maq ? `${maq.clave} · ${maq.descripcion}` : "Nueva máquina"}</h2>
      {!maq && <div className="grid sm:grid-cols-4 gap-3"><label className="text-sm">Clave<input className="inp mt-1" value={clave} maxLength={40} onChange={e => { limpia(); setClave(e.target.value); }} /></label>
        <label className="text-sm sm:col-span-3">Nombre<input className="inp mt-1" value={nombre} maxLength={300} placeholder="Ej. Revolvedora de 1 saco" onChange={e => { limpia(); setNombre(e.target.value); }} /></label></div>}
      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm"><legend className="sr-only">¿Es propia o rentada?</legend>
        {([["propia", "Es de la empresa"], ["rentada", "Es rentada"]] as const).map(([v, q]) => <label key={v} className="flex items-center gap-2"><input type="radio" name="modo" checked={op.modo === v} onChange={() => elige({ modo: v })} />{q}</label>)}</fieldset></section>

    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <section className="bg-white border border-line rounded-md p-4 space-y-2"><div><h3 className="font-bold">1. {propia ? "La máquina" : "La renta"}</h3><p className="text-sm text-slate-600">Todos los precios van sin IVA.</p></div>
        {propia ? <>{campo("valor", "Precio de la máquina nueva", "Completa, con llantas. Aunque la tuya ya sea usada.")}
          {campo("anios", "Años que la vas a usar")}{campo("horas_anio", "Horas que trabaja al año", "2,000 si trabaja casi todos los días.")}
          {campo("rescate", "Valor al venderla usada, en %", "De lo que costó nueva. Lo común es 20.")}
          {campo("mantenimiento", "Mantenimiento, en %", "De lo que se desgasta. Más alto si el trabajo es pesado.")}
          {campo("interes", "Tasa de interés al año, en %", "La del crédito, o lo que ganaría ese dinero en el banco.")}{campo("seguro", "Seguro al año, en %", "Del valor de la máquina.")}
          <details className="text-sm border-t border-line pt-2" open={inicial.llantas + inicial.piezas > 0}><summary className="cursor-pointer font-medium">Llantas y piezas que se cambian aparte</summary>
            {campo("llantas", "Precio del juego de llantas")}{campo("llantas_horas", "Horas que duran las llantas")}{campo("piezas", "Precio de piezas especiales", "Brocas, dientes, cuchillas, mangueras.")}{campo("piezas_horas", "Horas que duran las piezas")}</details></>
        : campo("renta_dia", "Renta por día", "Si la rentas por semana o mes, divide entre los días que trabaja.")}
      </section>
      <section className="bg-white border border-line rounded-md p-4 space-y-4"><div className="space-y-2"><h3 className="font-bold">2. Lo que consume</h3>
          <label className="text-sm flex items-center justify-between gap-3">Combustible<select className="inp w-40" value={op.energia} onChange={e => elige({ energia: e.target.value as Energia })}>{ENERGIAS.map(([v, q]) => <option key={v} value={v}>{q}</option>)}</select></label>
          {d.energia !== "ninguna" && <>{campo("consumo", d.energia === "electrica" ? "kWh por hora" : "Litros por hora")}{campo("precio_energia", d.energia === "electrica" ? "Precio por kWh" : "Precio por litro")}
            <details className="text-sm"><summary className="cursor-pointer underline">No sé cuánto gasta</summary>{campo("hp", "Potencia del motor, en HP", "Viene en la placa o en el manual.")}{campo("factor", "Qué tan forzada trabaja, en %", "80 es lo normal; 100 es a tope.")}
              {estimado > 0 && <p className="flex flex-wrap items-center gap-2">Gasta cerca de {estimado} {u} por hora. <button type="button" className="btn2" onClick={() => { limpia(); setT({ ...t, consumo: String(estimado) }); }}>Usar {estimado}</button></p>}
              <p className="text-xs text-slate-600">Es aproximado. Si conoces el consumo real, usa ese.</p></details></>}
          <details className="text-sm border-t border-line pt-2" open={inicial.aceite_litros + inicial.aceite_extra > 0}><summary className="cursor-pointer font-medium">Aceite</summary>
            {campo("aceite_litros", "Litros en cada cambio")}{campo("aceite_horas", "Horas entre cambios")}{campo("aceite_extra", "Litros que le agregas por hora", "Solo si se lo va acabando.")}{campo("precio_aceite", "Precio por litro de aceite")}</details></div>
        <div className="space-y-2 border-t border-line pt-3"><h3 className="font-bold">3. Quién la opera</h3>
          {!gente.length ? <p className="text-sm">No hay mano de obra por jornada en tu catálogo. Agrégala en Insumos para poder elegirla.</p> : <>{persona("operador", "Operador")}{persona("ayudante", "Ayudante")}</>}
          {campo("horas_turno", "Horas que trabaja la máquina al día", "Solo las que está trabajando de verdad. Con traslados y paros casi nunca son 8.")}</div></section></div>

    <section className="bg-white border border-line rounded-md p-4 space-y-3"><h3 className="font-bold">4. Resultado</h3>
      {r.falta ? <p className="text-sm">{r.falta}</p> : <>
        <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{(["Cargos fijos", "Consumos", "Operación"] as const).map(g => { const l = r.renglones.filter(x => x.grupo === g); return l.map((x, i) => <tr key={g + x.nombre}>
            <td className="td font-medium whitespace-nowrap">{i ? "" : g}</td><td className="td">{x.nombre}</td><td className="td text-slate-600">{x.cuenta}</td><td className="td text-right">{mxn(x.importe)}</td></tr>); })}
          <tr className="font-bold text-base"><td className="td" colSpan={3}>Costo por hora</td><td className="td text-right">{mxn(r.costo)}</td></tr></tbody></table></div>
        {r.avisos.map(a => <Ojo key={a}>{a}</Ojo>)}
        {cambia && <p className="text-sm">Hoy está en {mxn(maq.precio)} por hora{usos.length > 0 && <> y se usa en {usos.length === 1 ? "la matriz" : `${usos.length} matrices:`} {usos.slice(0, 5).join(", ")}{usos.length > 5 && "…"}</>}.</p>}
        <p className="text-sm text-slate-600">En la matriz se pone cuántas horas se ocupa por unidad. Si hace 10 m3 por hora, son 1 ÷ 10 = 0.1 hr por m3.{d.operador && " No agregues ahí otra vez al operador: ya va incluido."}</p></>}
      {listo && <div role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span><p>{listo}{listo.includes("ahora cuesta") && <> Si fue un error, deshazlo en <Link className="underline" href="/insumos/precios">Actualizar precios de golpe</Link>.</>}{!maquina && <> <a className="underline" href="/insumos/maquinaria?m=nueva">Agregar otra</a></>}</p></div>}
      {error && <Fallo e={error} />}
      {!r.falta && falta && <p className="text-sm flex gap-1.5 text-amber-900"><IconAlert className="w-4 h-4 shrink-0 mt-0.5" />{falta}</p>}
      <button type="button" className="btn" disabled={ocupado || !!falta} onClick={() => cambia ? dlg.current?.showModal() : guardar()}>{ocupado ? <Espera>Guardando…</Espera> : !maq ? "Agregar al catálogo" : cambia ? `Cambiar el precio a ${mxn(r.costo)}` : "Guardar los datos"}</button></section>

    {maq && <dialog ref={dlg} className="dlg" aria-labelledby="confirmar-maq"><div className="p-5 space-y-4 max-w-md">
      <h2 id="confirmar-maq" className="font-bold text-lg">¿Cambiar {maq.clave} de {mxn(maq.precio)} a {mxn(r.costo)} por hora?</h2>
      <p className="text-sm">{usos.length ? `Se recalculan las matrices que la usan (${usos.length}) y los presupuestos abiertos. Los entregados no cambian.` : "Ninguna matriz la usa todavía."}</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" onClick={guardar}>Sí, cambiar</button></div></div></dialog>}
  </div>;
}
