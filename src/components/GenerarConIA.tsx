"use client";
import { Espera } from "./Espera";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/Navegacion";
import { aceptarPropuesta, agregarFaltante, proponerApu, type RenglonIA, type ResultadoIA, type UsoIA } from "@/app/actions";
import { mxn, TIPOS, TIPOS_APU } from "@/lib/fmt";
import { IconAlert, IconCheck, IconPlus, IconX } from "./icons";

// Sección de uso diario del plan gratuito: barra y aviso cuando está por agotarse
function UsoDiario({ uso, compacto }: { uso: NonNullable<UsoIA>; compacto?: boolean }) {
  const quedan = Math.max(0, uso.limite - uso.usadas), pct = Math.min(100, (uso.usadas / uso.limite) * 100);
  const agotado = uso.agotado || quedan === 0, poco = !agotado && pct >= 80;
  if (compacto && !agotado && !poco) return null;
  const aviso = agotado ? "Se agotó el uso gratuito de hoy. Se reinicia en la madrugada (medianoche hora del Pacífico, 1–2 am en México)."
    : poco ? `El uso diario está por agotarse: ${quedan === 1 ? "queda 1 análisis" : `quedan ${quedan} análisis`} por hoy.` : "";
  return (<section aria-label="Uso diario de la IA" className={`text-sm p-2 border-l-4 ${agotado ? "border-red-700 bg-red-50" : poco ? "border-amber-500 bg-amber-50" : "border-line bg-paper"}`}>
    {!compacto && <div className="flex items-center justify-between gap-2"><b>Uso gratuito de hoy</b><span>{Math.min(uso.usadas, uso.limite)} de {uso.limite} análisis</span></div>}
    {!compacto && <div className="h-2 bg-white border border-line rounded-md mt-1" role="progressbar" aria-valuemin={0} aria-valuemax={uso.limite} aria-valuenow={Math.min(uso.usadas, uso.limite)}>
      <div className={`h-full ${agotado ? "bg-red-700" : poco ? "bg-amber-500" : "bg-navy"}`} style={{ width: `${agotado ? 100 : pct}%` }} /></div>}
    {aviso && <p className={`flex items-start gap-1.5 ${compacto ? "" : "mt-1"} ${agotado ? "text-red-800" : "text-amber-900"}`}><IconAlert />{aviso}</p>}
  </section>);
}

type Fila = RenglonIA & { usar: boolean; texto: string };
type Faltante = { descripcion: string; unidad: string; tipo: string; cantidad: number };

// Un insumo que falta: con "Agregar" se abre un mini formulario ya lleno; normalmente solo hay que escribir el precio
function FaltanteFila({ f, apuUnidad, onAgregado }: { f: Faltante; apuUnidad: string; onAgregado: (r: RenglonIA) => void }) {
  const [abierto, setAbierto] = useState(false), [guardando, setGuardando] = useState(false), [error, setError] = useState<Aviso | null>(null);
  const [d, setD] = useState({ descripcion: f.descripcion.replace(/ \(clave que no existe en tu catálogo\)$/, ""), unidad: f.unidad, tipo: TIPOS[f.tipo] ? f.tipo : "material", cantidad: String(f.cantidad || ""), precio: "" });
  const cambia = (k: keyof typeof d) => (e: { target: { value: string } }) => setD(x => ({ ...x, [k]: e.target.value }));
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const faltan = [!d.descripcion.trim() && "la descripción", !d.unidad.trim() && "la unidad", (d.precio.trim() === "" || !(Number(d.precio) >= 0)) && "el precio", !(Number(d.cantidad) > 0) && "la cantidad"].filter(Boolean);
    if (faltan.length) { setError({ titulo: `Falta ${faltan.join(", ")}.`, ayuda: "Llena esos campos y vuelve a presionar «Agregar al catálogo»." }); return; }
    setGuardando(true); setError(null);
    try {
      const res = await agregarFaltante({ descripcion: d.descripcion.trim(), unidad: d.unidad.trim(), tipo: d.tipo, precio: Number(d.precio), cantidad: Number(d.cantidad) });
      if (!res.ok) { setError({ titulo: res.error, ayuda: res.ayuda }); return; }
      onAgregado(res.renglon);
    } catch { setError(SIN_CONEXION); }
    finally { setGuardando(false); }
  }
  if (!abierto) return (<li className="flex flex-wrap items-center justify-between gap-2 bg-white p-2">
    <span>{f.descripcion}{f.unidad && <span className="text-slate-600"> — {f.cantidad} {f.unidad}/{apuUnidad}</span>}{TIPOS[f.tipo] && <span className="text-slate-600"> ({TIPOS[f.tipo]})</span>}</span>
    <button type="button" className="btn2 inline-flex items-center gap-1" onClick={() => setAbierto(true)}><IconPlus />Agregar</button></li>);
  return (<li className="bg-white p-2"><form onSubmit={guardar} className="grid gap-2 sm:grid-cols-6 items-end" autoComplete="off">
    <label className="sm:col-span-2">Descripción<input value={d.descripcion} onChange={cambia("descripcion")} maxLength={300} className="inp" /></label>
    <label>Tipo<select value={d.tipo} onChange={cambia("tipo")} className="inp">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <label>Unidad<input value={d.unidad} onChange={cambia("unidad")} maxLength={20} className="inp" placeholder="pza, m, kg" /></label>
    <label>Cantidad por {apuUnidad}<input type="number" step="any" min="0" value={d.cantidad} onChange={cambia("cantidad")} className="inp" /></label>
    <label className="font-bold">Precio unitario $<input type="number" step="any" min="0" value={d.precio} onChange={cambia("precio")} className="inp" autoFocus placeholder="0.00" /></label>
    {d.tipo === "mano_obra" && <p className="sm:col-span-6 text-xs text-slate-600">Se guarda con FSR 1; ajústalo después en Insumos si aplica.</p>}
    {error && <div role="alert" className="sm:col-span-6 text-red-800"><b>{error.titulo}</b> {error.ayuda}</div>}
    <div className="sm:col-span-6 flex gap-2">
      <button type="submit" className="btn inline-flex items-center gap-1.5" disabled={guardando}><IconCheck />{guardando ? <Espera>Agregando…</Espera> : "Agregar al catálogo"}</button>
      <button type="button" className="btn2" onClick={() => { setAbierto(false); setError(null); }} disabled={guardando}>Cancelar</button>
    </div>
  </form></li>);
}
// Error con "qué pasó" (titulo) y "qué hacer" (ayuda)
type Aviso = { titulo: string; ayuda?: string };
const SIN_CONEXION: Aviso = { titulo: "No se pudo conectar con el servidor.", ayuda: "Revisa tu conexión a internet, recarga la página y vuelve a intentar." };

// Pide a la IA una propuesta de renglones con el catálogo de la empresa. Nada se guarda hasta que el usuario revisa y acepta.
export function GenerarConIA({ apuId, apuUnidad, actuales, uso: usoInicial }: { apuId: string; apuUnidad: string; actuales: { clave: string; esMatriz: boolean; cantidad: number }[]; uso: UsoIA }) {
  const r = useRouter();
  const [abierto, setAbierto] = useState(false), [indicaciones, setIndicaciones] = useState("");
  const [estado, setEstado] = useState<"" | "pensando" | "guardando">(""), [error, setError] = useState<Aviso | null>(null);
  const [filas, setFilas] = useState<Fila[] | null>(null), [uso, setUso] = useState<UsoIA>(usoInicial);
  const [faltantes, setFaltantes] = useState<Faltante[]>([]), [notas, setNotas] = useState("");
  const [sugerencias, setSugerencias] = useState<string[]>([]);
  // Cada sugerencia elegida es una línea de las indicaciones: un clic la agrega y otro la quita
  const lineas = indicaciones.split("\n").map(l => l.trim()).filter(Boolean);
  const elegida = (t: string) => lineas.includes(t);
  const alternar = (t: string) => setIndicaciones((elegida(t) ? lineas.filter(l => l !== t) : [...lineas, t]).join("\n"));

  // Lo que la matriz ya tiene sale desmarcado, para no cobrarlo doble
  const yaEsta = (r: RenglonIA) => actuales.filter(a => a.clave === r.clave && a.esMatriz === r.esMatriz);
  const aFila = (r: RenglonIA): Fila => ({ ...r, usar: !yaEsta(r).length, texto: String(r.cantidad) });

  async function generar() {
    setEstado("pensando"); setError(null); setFilas(null);
    try {
      const res: ResultadoIA = await proponerApu(apuId, indicaciones);
      if (res.uso !== undefined) setUso(res.uso);
      if (!res.ok) { setError({ titulo: res.error, ayuda: res.ayuda }); return; }
      setFilas(res.renglones.map(aFila));
      setFaltantes(res.faltantes); setNotas(res.notas); setSugerencias(res.sugerencias);
    } catch { setError(SIN_CONEXION); }
    finally { setEstado(""); }
  }
  async function aceptar() {
    const sel = (filas ?? []).filter(f => f.usar);
    const malas = sel.filter(f => !(Number(f.texto) > 0)).map(f => f.clave);
    if (malas.length) { setError({ titulo: `Falta una cantidad válida en: ${malas.join(", ")}.`, ayuda: "Escribe un número mayor a 0 o desmarca ese renglón." }); return; }
    setEstado("guardando"); setError(null);
    try {
      const res = await aceptarPropuesta(apuId, sel.map(f => ({ clave: f.clave, esMatriz: f.esMatriz, cantidad: Number(f.texto) })));
      if (!res.ok) { setError({ titulo: res.error, ayuda: res.ayuda }); return; }
      setFilas(null); setAbierto(false); setIndicaciones(""); r.refresh();
    } catch { setError(SIN_CONEXION); }
    finally { setEstado(""); }
  }
  const cambia = (i: number, p: Partial<Fila>) => setFilas(fs => fs!.map((f, k) => k === i ? { ...f, ...p } : f));
  const usados = (filas ?? []).filter(f => f.usar), repetidos = (filas ?? []).filter(f => yaEsta(f).length).length;
  const ocupado = estado !== "", sinUso = !!uso?.agotado;
  const cerrar = () => { setAbierto(false); setFilas(null); setError(null); };

  if (!abierto) return (<div className="space-y-2">
    <button type="button" className={actuales.length ? "btn2" : "btn"} onClick={() => setAbierto(true)} title="La IA propone los renglones usando tu catálogo; tú revisas antes de guardar">✦ {actuales.length ? "Pedir más ideas a la IA" : "Que la IA me diga qué lleva"}</button>
    {uso && <UsoDiario uso={uso} compacto />}</div>);
  return (<section className="bg-white border-2 border-navy rounded-md p-4 space-y-4" aria-label="Generar análisis con IA">
    {/* Encabezado: título, uso de hoy y cerrar */}
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h2 className="font-bold text-lg">✦ Análisis con IA</h2>
      <div className="flex items-center gap-3">{uso && <UsoChip uso={uso} />}
        <button type="button" className="icon-btn" onClick={cerrar} title="Cerrar" aria-label="Cerrar"><IconX /></button></div>
    </div>
    {uso && <UsoDiario uso={uso} compacto />}
    {error && <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-2 text-sm flex items-start gap-2">
      <span className="text-red-700 mt-0.5 shrink-0"><IconAlert /></span>
      <div><p className="font-bold text-red-800">{error.titulo}</p>{error.ayuda && <p className="text-slate-700">{error.ayuda}</p>}</div></div>}

    {estado === "pensando" ? <div className="bg-paper p-4 text-center" role="status" aria-live="polite">
        <p className="font-bold"><Espera>Pensando qué lleva este trabajo…</Espera></p><p className="text-sm text-slate-600">Puede tardar hasta un minuto. No cierres esta ventana.</p>
        <div aria-hidden="true" className="mt-4 space-y-2">{[92, 78, 86, 64].map(w => <div key={w} className="hueso h-5" style={{ width: `${w}%` }} />)}</div></div>

    : !filas ? <>
      {/* Antes de generar: solo indicaciones y un botón */}
      <p className="text-sm text-slate-600">La IA arma los renglones usando <b>solo tu catálogo</b>. Tú revisas y nada se guarda hasta que lo confirmes.
        {actuales.length > 0 && " Se agregan a los renglones que la matriz ya tiene; los que se repitan saldrán desmarcados."}</p>
      <Advertencia corta />
      <label className="text-sm block font-medium">¿Algún detalle del concepto? <span className="font-normal text-slate-600">(opcional)</span>
        <textarea value={indicaciones} onChange={e => setIndicaciones(e.target.value)} rows={2} maxLength={1000} className="inp font-normal"
          placeholder="Ej. junteo con mortero 1:4, altura hasta 3 m, sin castillos" /></label>
      <button type="button" className="btn" onClick={generar} disabled={ocupado || sinUso}>✦ Generar propuesta</button>
    </>

    : <>
      {/* Paso 1: revisar */}
      <div className="space-y-2">
        <Paso n={1} titulo="Revisa la propuesta" texto="Desmarca lo que no aplique y corrige cantidades si hace falta." />
        <Advertencia />
        {notas && <p className="text-sm text-slate-600"><b>La IA supuso:</b> {notas}</p>}
        {repetidos > 0 && <p className="text-sm border-l-4 border-amber-500 bg-amber-50 p-2"><b>{repetidos === 1 ? "1 renglón ya está en la matriz y sale desmarcado." : `${repetidos} renglones ya están en la matriz y salen desmarcados.`}</b> Si los marcas, se suman a lo que ya tienes y se cobran además de eso.</p>}
        {!filas.length ? <p className="text-sm bg-paper p-2">La IA no encontró insumos adecuados en tu catálogo. Agrega los que faltan en el paso 2.</p> :
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="th w-8"><span className="sr-only">Usar</span></th><th className="th">Clave</th><th className="th">Descripción</th>
          <th className="th text-right">Cantidad por {apuUnidad}</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th></tr></thead>
          <tbody>{filas.map((f, i) => { const ya = yaEsta(f); return (<tr key={i} className={ya.length ? "bg-amber-50" : f.usar ? "" : "opacity-50"}>
            <td className="td"><input type="checkbox" checked={f.usar} onChange={e => cambia(i, { usar: e.target.checked })} aria-label={`Usar ${f.clave}`} /></td>
            <td className="td whitespace-nowrap">{f.clave}<div className="text-xs text-slate-600">{f.esMatriz ? TIPOS_APU[f.tipo] : TIPOS[f.tipo]}</div></td>
            <td className="td">{f.descripcion}<div className="text-xs text-slate-600">{f.justificacion}</div>
              {ya.length > 0 && <div className="text-xs text-amber-900 mt-1 flex items-start gap-1"><IconAlert />Ya está en la matriz con {Number(ya.reduce((s, a) => s + a.cantidad, 0).toFixed(6))} {f.unidad}/{apuUnidad}{ya.length > 1 && ` (en ${ya.length} renglones)`}.</div>}</td>
            <td className="td text-right whitespace-nowrap"><input type="number" step="any" min="0" value={f.texto} onChange={e => cambia(i, { texto: e.target.value })} className="inp w-24 text-right" aria-label={`Cantidad de ${f.clave}`} />
              <span className="ml-1 text-xs text-slate-600">{f.unidad}/{apuUnidad}</span></td>
            <td className="td text-right">{mxn(f.precio)}</td><td className="td text-right">{mxn((Number(f.texto) || 0) * f.precio)}</td></tr>); })}</tbody></table></div>}
      </div>

      {/* Paso 2: completar lo que falta (solo si hay) */}
      {faltantes.length > 0 && <div className="space-y-2">
        <Paso n={2} titulo={`Completa lo que falta (${faltantes.length})`} texto="No está en tu catálogo. Presiona Agregar y escribe el precio: se crea con clave automática y pasa a la tabla de arriba." />
        <ul className="space-y-2">{faltantes.map((f, i) => <FaltanteFila key={`${i}-${f.descripcion}`} f={f} apuUnidad={apuUnidad}
          onAgregado={renglon => { setFaltantes(fs => fs.filter(x => x !== f)); setFilas(fs => [...(fs ?? []).filter(x => x.clave !== renglon.clave), aFila(renglon)]); }} />)}</ul>
        <p className="text-xs text-slate-600">Si prefieres, puedes omitirlo o darlo de alta después en <Link className="underline" href="/insumos">Insumos</Link>.</p>
      </div>}

      {/* Paso final: confirmar */}
      <div className="space-y-2">
        <Paso n={faltantes.length > 0 ? 3 : 2} titulo="Confirma" />
        <div className="flex flex-wrap items-center justify-between gap-3 bg-paper p-3">
          <div><div className="text-xs text-slate-600">Costo directo propuesto · {usados.length} {usados.length === 1 ? "renglón" : "renglones"}</div>
            <div className="text-xl font-bold">{mxn(usados.reduce((s, f) => s + (Number(f.texto) || 0) * f.precio, 0))}</div>
            <div className="text-xs text-slate-600">Sin herramienta ni seguridad: la matriz los suma sola.</div>
            <div className="text-xs text-amber-900 mt-1 flex items-center gap-1"><IconAlert />Antes de agregar, confirma que las cantidades coinciden con tu obra.</div></div>
          <div className="flex gap-2">
            <button type="button" className="btn2" onClick={cerrar} disabled={ocupado}>Descartar</button>
            <button type="button" className="btn inline-flex items-center gap-1.5" onClick={aceptar} disabled={ocupado || !usados.length}>
              <IconCheck />{estado === "guardando" ? <Espera>Agregando…</Espera> : "Agregar a la matriz"}</button>
          </div>
        </div>
      </div>

      {/* Sugerencias: recomendaciones de la IA para mejorar el análisis y generar otra propuesta */}
      <section aria-label="Sugerencias" className="border border-line rounded-md bg-white p-4 space-y-3">
        <div><h3 className="text-xl font-bold uppercase tracking-wide">💡 Sugerencias</h3>
          <p className="text-sm text-slate-700">Son <b>recomendaciones de la IA</b> para mejorar este análisis; como todo lo que propone, pueden no aplicar o estar equivocadas. Si alguna aplica a tu obra, elígela y genera una nueva propuesta con ese cambio.
            Si ninguna aplica, ignóralas: la propuesta de arriba ya está lista para agregar.</p></div>
        {sugerencias.length > 0 ? <div className="flex flex-wrap gap-2">{sugerencias.map(t => <button key={t} type="button" onClick={() => alternar(t)} aria-pressed={elegida(t)}
            className={`px-3 py-1.5 border-2 rounded-full text-sm ${elegida(t) ? "bg-navy text-white border-navy" : "bg-white border-line hover:border-hard hover:text-hard-oscuro"}`}>{elegida(t) ? "✓ " : "+ "}{t}</button>)}</div>
          : <p className="text-sm text-slate-600">La IA no tiene recomendaciones para este concepto.</p>}
        <details className="text-sm" open={indicaciones.trim() !== "" && !sugerencias.some(elegida) || undefined}>
          <summary className="cursor-pointer">Escribir otro cambio</summary>
          <textarea value={indicaciones} onChange={e => setIndicaciones(e.target.value)} rows={2} maxLength={1000} className="inp mt-1"
            placeholder="Ej. altura hasta 3 m, sin castillos" aria-label="Cambios para la nueva propuesta" /></details>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn2" onClick={generar} disabled={ocupado || sinUso || !indicaciones.trim()}>
            {sugerencias.some(elegida) ? `Generar nueva propuesta con ${sugerencias.filter(elegida).length === 1 ? "este cambio" : "estos cambios"}` : "Generar nueva propuesta"}</button>
          <span className="text-xs text-slate-600">{indicaciones.trim() ? `Reemplaza la propuesta actual${uso ? " y usa 1 de tus análisis de hoy" : ""}.` : "Elige una sugerencia o escribe un cambio."}</span>
        </div>
      </section>
    </>}
  </section>);
}

// Aviso de que la IA puede equivocarse: la propuesta es un apoyo y la revisa una persona
function Advertencia({ corta }: { corta?: boolean }) {
  if (corta) return <p className="text-xs text-amber-900 flex items-start gap-1.5"><span className="shrink-0 mt-0.5"><IconAlert /></span>
    La IA puede equivocarse. Su propuesta es un punto de partida: siempre revísala antes de usarla en un presupuesto.</p>;
  return (<div role="note" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm flex items-start gap-2">
    <span className="text-amber-700 shrink-0 mt-0.5"><IconAlert /></span>
    <div><p className="font-bold text-amber-900">La IA puede estar equivocada. Revisa antes de usar.</p>
      <ul className="list-disc pl-5 text-slate-700">
        <li>Las <b>cantidades, rendimientos y desperdicios</b> son estimaciones generales, no de tu obra ni de tu región.</li>
        <li>Puede <b>olvidar insumos</b>, incluir de más o elegir uno equivocado de tu catálogo.</li>
        <li>No sustituye el criterio de un ingeniero de costos: <b>tú eres responsable</b> de validar el análisis antes de presentarlo.</li>
      </ul></div></div>);
}
// Título de cada paso con su número
function Paso({ n, titulo, texto }: { n: number; titulo: string; texto?: string }) {
  return (<div><h3 className="font-bold flex items-center gap-2">
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-navy text-white text-xs">{n}</span>{titulo}</h3>
    {texto && <p className="text-sm text-slate-600 ml-8">{texto}</p>}</div>);
}
// Uso de hoy en el encabezado: corto, con mini barra
function UsoChip({ uso }: { uso: NonNullable<UsoIA> }) {
  const pct = Math.min(100, (uso.usadas / uso.limite) * 100), agotado = uso.agotado || uso.usadas >= uso.limite, poco = !agotado && pct >= 80;
  return (<div className="text-xs text-slate-600 flex items-center gap-2" title="Análisis gratuitos usados hoy">
    <span>Hoy: <b className="text-ink">{Math.min(uso.usadas, uso.limite)} de {uso.limite}</b></span>
    <span className="w-16 h-1.5 bg-paper border border-line" role="progressbar" aria-label="Uso de hoy" aria-valuemin={0} aria-valuemax={uso.limite} aria-valuenow={Math.min(uso.usadas, uso.limite)}>
      <span className={`block h-full ${agotado ? "bg-red-700" : poco ? "bg-amber-500" : "bg-navy"}`} style={{ width: `${agotado ? 100 : pct}%` }} /></span></div>);
}

