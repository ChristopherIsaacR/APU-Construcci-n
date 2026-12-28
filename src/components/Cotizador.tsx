"use client";
import { Bajar } from "./Bajar";
import { Espera } from "./Espera";
import Link, { useNavegacion } from "@/components/Navegacion";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { elegirProveedor, guardarCotizaciones, quitarCotizacion, type Resultado } from "@/app/insumos/cotizador/actions";
import { alAgregar, elegida, llano, porUnidad, vencida, type Cotizacion, type InsumoCot } from "@/lib/cotizador";
import { mxn } from "@/lib/fmt";
import { leerArchivo } from "@/lib/importar";
import { porLista } from "@/lib/precios";
import { IconAlert, IconCheck, IconPlus, IconTrash } from "./icons";

type Aviso = { error: string; ayuda?: string };
const SIN_CONEXION: Aviso = { error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página para ver si se alcanzó a guardar." };
const POR_VEZ = 100;
const dinero = (v: number) => (v > 0 && v < 1 ? `$${v}` : mxn(v)); // $0.0125 no debe verse como $0.01
const dia = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;
const resumen = (r: Extract<Resultado, { ok: true }>) => r.precios ? `${r.precios === 1 ? "Cambió 1 precio" : `Cambiaron ${r.precios} precios`} y se ${r.matrices === 1 ? "recalculó" : "recalcularon"} ${cuantos(r.matrices, "matriz", "matrices")} en ${cuantos(r.obras, "obra sin entregar", "obras sin entregar")}.` : "Los precios en uso no cambiaron.";

export function Cotizador({ insumos, cotizaciones, obras, obra, hoy, edita }: { insumos: InsumoCot[]; cotizaciones: Cotizacion[]; obras: { id: string; nombre: string }[]; obra: string; hoy: string; edita: boolean }) {
  const r = useRouter(), { ir } = useNavegacion();
  const [busca, setBusca] = useState(""), [estado, setEstado] = useState(""), [ver, setVer] = useState(POR_VEZ);
  const [nueva, setNueva] = useState<InsumoCot | null>(null), [lista, setLista] = useState(false);
  const [listo, setListo] = useState<{ texto: string; precios: number } | null>(null), [error, setError] = useState<Aviso | null>(null), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const de = useMemo(() => { const m = new Map<string, Cotizacion[]>(); for (const c of cotizaciones) m.set(c.insumo_id, [...(m.get(c.insumo_id) ?? []), c]); m.forEach(cs => cs.sort((a, b) => a.precio - b.precio)); return m; }, [cotizaciones]);
  const proveedores = useMemo(() => [...new Set(cotizaciones.map(c => c.proveedor))].sort((a, b) => a.localeCompare(b, "es")), [cotizaciones]);
  const filas = useMemo(() => insumos.map(i => { const cs = de.get(i.id) ?? [], usa = elegida(cs, i.fijo, hoy); return { i, cs, usa, estado: !cs.length ? "sin" : !usa ? "vencida" : usa.precio !== i.precio ? "distinto" : "bien" }; }), [insumos, de, hoy]);
  const n = (e: string) => filas.filter(f => f.estado === e).length, palabras = llano(busca).split(" ").filter(Boolean);
  const vistas = filas.filter(f => (!estado || f.estado === estado) && palabras.every(p => llano(`${f.i.clave} ${f.i.descripcion} ${f.cs.map(c => c.proveedor).join(" ")}`).includes(p)));

  function bien(texto: string, x: Extract<Resultado, { ok: true }>) { setListo({ texto: `${texto} ${resumen(x)}`, precios: x.precios }); setError(null); setNueva(null); setLista(false); dlg.current?.close(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function hacer(texto: string, f: () => Promise<Resultado>) {
    setOcupado(true); setError(null); setListo(null);
    try { const x = await f(); if (x.ok) bien(texto, x); else { setError(x); window.scrollTo({ top: 0, behavior: "smooth" }); } } catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  return <div className="space-y-4">
    {listo && <div role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span><p>{listo.texto}{listo.precios > 0 && <> Si fue un error, puedes <Link className="underline" href="/insumos/precios">deshacerlo aquí</Link>.</>}</p></div>}
    {error && <Fallo e={error} />}
    <section className="bg-white border border-line rounded-md p-3 space-y-3">
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-sm">Materiales de<select className="inp" value={obra} onChange={e => (ir ?? r.push)(`/insumos/cotizador${e.target.value ? `?obra=${e.target.value}` : ""}`)}><option value="">Todo el catálogo</option>{obras.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
        <label className="text-sm">Buscar<input className="inp" value={busca} onChange={e => { setBusca(e.target.value); setVer(POR_VEZ); }} placeholder="Material, clave o proveedor" maxLength={80} /></label>
        <label className="text-sm">Mostrar<select className="inp" value={estado} onChange={e => { setEstado(e.target.value); setVer(POR_VEZ); }}><option value="">Todos ({filas.length})</option><option value="sin">Sin cotizar ({n("sin")})</option><option value="vencida">Con la cotización vencida ({n("vencida")})</option><option value="distinto">Con otro precio en uso ({n("distinto")})</option><option value="bien">Al día ({n("bien")})</option></select></label></div>
      {insumos.length > 0 && <div className="flex flex-wrap gap-2"><Bajar href={`/insumos/cotizador/solicitud${obra ? `?obra=${obra}` : ""}`} title="Un Excel para mandárselo al proveedor: solo llena la columna de precio">Descargar lista para el proveedor</Bajar>
        {edita && <button type="button" className="btn2" aria-expanded={lista} onClick={() => { setLista(!lista); setListo(null); }}>{lista ? "Cerrar la lista" : "Subir la lista con sus precios"}</button>}</div>}
    </section>
    {lista && <SubirLista insumos={insumos} de={de} proveedores={proveedores} hoy={hoy} bien={bien} />}

    {!insumos.length ? <p>{obra ? "Esta obra todavía no lleva materiales. Agrega conceptos con su análisis." : "Aún no hay materiales en el catálogo. Agrégalos primero en Insumos."}</p>
    : !vistas.length ? <p>Ningún material coincide.</p>
    : <ul className="bg-white border border-line rounded-md divide-y divide-line">{vistas.slice(0, ver).map(({ i, cs, usa, estado: e }) => <li key={i.id} className="p-3 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64"><b>{i.clave}</b> {i.descripcion}
          <div className="text-sm text-slate-600">{[e === "sin" && "Sin cotización", i.cantidad && `Se necesitan ${i.cantidad.toLocaleString("es-MX", { maximumFractionDigits: 2 })} ${i.unidad}`, i.fijo ? `Siempre de ${i.fijo}` : cs.length > 1 && "Se usa el más barato"].filter(Boolean).join(" · ")}</div></div>
        <div className="sm:text-right"><div className="font-bold">{dinero(i.precio)}</div><div className="text-xs text-slate-600">en uso, por {i.unidad}</div></div>
        {edita && <button type="button" className="btn2 text-sm" onClick={() => { setNueva(i); setListo(null); setError(null); dlg.current?.showModal(); }}><IconPlus />Cotizar</button>}</div>
      {e === "vencida" && <p className="text-sm text-amber-900">{i.fijo && cs.some(c => !vencida(c, hoy)) ? `La cotización de ${i.fijo} ya venció.` : "Sus cotizaciones ya vencieron."} Se sigue usando el último precio: pide uno nuevo.</p>}
      {e === "distinto" && usa && <p className="text-sm text-amber-900 flex flex-wrap items-center gap-2">El precio en uso no es el de la cotización ({dinero(usa.precio)} de {usa.proveedor}).{edita && <button type="button" className="btn2 text-sm" disabled={ocupado} onClick={() => hacer(`${i.clave}:`, () => elegirProveedor(i.id, i.fijo))}>Usar {dinero(usa.precio)}</button>}</p>}
      {cs.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-sm"><thead><tr><th className="th">Proveedor</th><th className="th">Cotizó</th><th className="th text-right">Por {i.unidad}, sin IVA</th><th className="th">Fecha</th><th className="th">Vence</th><th className="th" /></tr></thead>
        <tbody>{cs.map(c => { const v = vencida(c, hoy), es = c === usa; return <tr key={c.id} className={`align-top ${v ? "text-slate-500" : ""}`}><td className="td">{c.proveedor}{es && <span className="ml-2 rounded-sm bg-green-100 text-green-900 text-xs font-medium px-1.5 py-0.5 whitespace-nowrap">{i.precio === c.precio ? "En uso" : "Le toca"}</span>}{c.nota && <div className="text-xs text-slate-600">{c.nota}</div>}</td>
          <td className="td">{dinero(c.capturado)}{c.presentacion && ` por ${c.presentacion}`}{c.con_iva ? " con IVA" : ""}</td><td className="td text-right font-medium">{dinero(c.precio)}</td><td className="td whitespace-nowrap">{dia(c.fecha)}</td><td className="td whitespace-nowrap">{c.vence ? `${dia(c.vence)}${v ? " (vencida)" : ""}` : "Sin fecha"}</td>
          <td className="td"><div className="flex justify-end items-center gap-3">{edita && (i.fijo && llano(i.fijo) === llano(c.proveedor) ? <button type="button" className="underline whitespace-nowrap" disabled={ocupado} onClick={() => hacer(`${i.clave} usará el más barato.`, () => elegirProveedor(i.id, null))}>Usar el más barato</button> : !v && cs.length > 1 && <button type="button" className="underline whitespace-nowrap" disabled={ocupado} onClick={() => hacer(`${i.clave} usará siempre a ${c.proveedor}.`, () => elegirProveedor(i.id, c.proveedor))}>Usar siempre este</button>)}
            {edita && <Quitar c={c} ocupado={ocupado} si={() => hacer(`Se quitó la cotización de ${c.proveedor}.`, () => quitarCotizacion(c.id))} />}</div></td></tr>; })}</tbody></table></div>}
    </li>)}</ul>}
    {vistas.length > ver && <button type="button" className="btn2" onClick={() => setVer(ver + POR_VEZ)}>Ver más ({vistas.length - ver})</button>}
    <datalist id="proveedores">{proveedores.map(p => <option key={p} value={p} />)}</datalist>
    <dialog ref={dlg} className="dlg w-[min(94vw,34rem)]" aria-label="Agregar cotización" onClose={() => setNueva(null)}>{nueva && <Nueva key={nueva.id} i={nueva} cs={de.get(nueva.id) ?? []} hoy={hoy} bien={bien} cerrar={() => dlg.current?.close()} />}</dialog>
  </div>;
}

function Quitar({ c, ocupado, si }: { c: Cotizacion; ocupado: boolean; si: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  return <><button type="button" className="icon-btn" title="Quitar esta cotización" aria-label={`Quitar la cotización de ${c.proveedor}`} disabled={ocupado} onClick={() => dlg.current?.showModal()}><IconTrash /></button>
    <dialog ref={dlg} className="dlg text-left text-ink" aria-label="Quitar cotización"><div className="p-5 space-y-4 max-w-md"><h2 className="font-bold text-lg">¿Quitar la cotización de {c.proveedor}?</h2>
      <p className="text-sm">{dinero(c.precio)}, del {dia(c.fecha)}. Si es la que está en uso, el precio pasa a la siguiente que toque. Si antes te había dado otro precio, vuelve a aparecer.</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" autoFocus onClick={() => dlg.current?.close()}>Cancelar</button><button type="button" className="btn" onClick={() => { dlg.current?.close(); si(); }}>Sí, quitar</button></div></div></dialog></>;
}

type Bien = (texto: string, x: Extract<Resultado, { ok: true }>) => void;
const MUY_DISTINTO = 50; // por ciento
function Nueva({ i, cs, hoy, bien, cerrar }: { i: InsumoCot; cs: Cotizacion[]; hoy: string; bien: Bien; cerrar: () => void }) {
  const [prov, setProv] = useState(""), [precio, setPrecio] = useState(""), [iva, setIva] = useState(false), [otra, setOtra] = useState(false), [pres, setPres] = useState(""), [cont, setCont] = useState("");
  const [fecha, setFecha] = useState(hoy), [vence, setVence] = useState(""), [nota, setNota] = useState(""), [seguro, setSeguro] = useState(false);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<Aviso | null>(null);
  const p = Number(precio), c = otra ? Number(cont) : 1, unidad = p > 0 && c > 0 ? porUnidad(p, c, iva) : 0;
  const queda = unidad > 0 ? alAgregar(cs, i.fijo, { proveedor: prov, precio: unidad, vence: vence || null, fecha }, hoy) : null;
  const pct = i.precio > 0 && unidad > 0 ? (unidad / i.precio - 1) * 100 : 0, raro = Math.abs(pct) >= MUY_DISTINTO;
  const falta = !prov.trim() ? "Escribe el proveedor." : !(p > 0) ? "Escribe el precio." : otra && !(c > 0) ? `Escribe cuántos ${i.unidad} trae.` : !(unidad > 0) ? "El precio por unidad queda en cero." : !fecha ? "Escribe la fecha." : vence && vence < fecha ? "La fecha en que vence es anterior a la de la cotización." : "";
  async function guardar() {
    setOcupado(true); setError(null);
    try { const x = await guardarCotizaciones({ proveedor: prov, fecha, vence: vence || null, con_iva: iva, nota, filas: [{ insumo_id: i.id, capturado: p, contenido: c, presentacion: otra ? pres : "" }] }); if (x.ok) bien(`Se guardó la cotización de ${prov.trim()}.`, x); else setError(x); }
    catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  return <div className="p-5 space-y-4 text-sm"><div><h2 className="font-bold text-lg">Agregar cotización</h2><p>{i.clave} {i.descripcion}</p></div>
    <label className="block">Proveedor<input className="inp" list="proveedores" value={prov} onChange={e => setProv(e.target.value)} maxLength={120} autoFocus placeholder="Ej. Casa de materiales López" /></label>
    <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={otra} onChange={e => { setOtra(e.target.checked); setSeguro(false); }} /><span>No lo vende por <b>{i.unidad}</b>, sino por bulto, caja, viaje u otra cosa</span></label>
    {otra && <div className="grid grid-cols-2 gap-3"><label>¿Cómo lo vende?<input className="inp" value={pres} onChange={e => setPres(e.target.value)} maxLength={60} placeholder="Ej. bulto de 50 kg" /></label><label>¿Cuántos {i.unidad} trae?<input className="inp" type="number" min={0} step="any" inputMode="decimal" value={cont} onChange={e => { setCont(e.target.value); setSeguro(false); }} placeholder={/^ton/i.test(i.unidad) ? "Un bulto de 50 kg = 0.05" : ""} /></label></div>}
    <div className="grid grid-cols-2 gap-3 items-end"><label>Precio por {otra ? pres.trim() || "presentación" : i.unidad}<input className="inp" type="number" min={0} step="any" inputMode="decimal" value={precio} onChange={e => { setPrecio(e.target.value); setSeguro(false); }} /></label>
      <label className="flex items-center gap-2 pb-2"><input type="checkbox" checked={iva} onChange={e => { setIva(e.target.checked); setSeguro(false); }} />Ya incluye IVA</label></div>
    <div className="grid grid-cols-2 gap-3"><label>Fecha de la cotización<input className="inp" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></label><label>Vence <span className="text-slate-600">(opcional)</span><input className="inp" type="date" value={vence} min={fecha} onChange={e => setVence(e.target.value)} /></label></div>
    <label className="block">Nota <span className="text-slate-600">(opcional)</span><input className="inp" value={nota} onChange={e => setNota(e.target.value)} maxLength={300} placeholder="Ej. puesto en obra, a partir de 5 ton" /></label>
    {unidad > 0 && <div role="status" className="border-l-4 border-navy bg-paper p-3"><p>Son <b>{dinero(unidad)} por {i.unidad}</b>, sin IVA.</p>
      {prov.trim() && <p>{!queda ? "Se guarda, pero no cambia el precio porque ya está vencida o elegiste otro proveedor." : queda.precio === i.precio ? `El precio en uso se queda en ${dinero(i.precio)}${llano(queda.proveedor) !== llano(prov) ? `, de ${queda.proveedor}` : ""}.` : <>El precio en uso cambia de {dinero(i.precio)} a <b>{dinero(queda.precio)}</b>.</>}</p>}</div>}
    {raro && <label className="flex items-start gap-2 border-l-4 border-amber-500 bg-amber-50 p-3"><input type="checkbox" className="mt-0.5" checked={seguro} onChange={e => setSeguro(e.target.checked)} /><span><b className="text-amber-900">Es {Math.abs(pct).toFixed(0)} % {pct > 0 ? "más caro" : "más barato"} que el precio en uso.</b> Revisa la unidad y el IVA. Marca aquí si es correcto.</span></label>}
    {error && <Fallo e={error} />}
    <div className="flex flex-wrap items-center justify-end gap-2">{falta && (prov || precio) && <span className="text-slate-600 mr-auto">{falta}</span>}<button type="button" className="btn2" onClick={cerrar}>Cancelar</button><button type="button" className="btn" disabled={ocupado || !!falta || (raro && !seguro)} onClick={guardar}>{ocupado ? <Espera>Guardando…</Espera> : "Guardar y actualizar"}</button></div></div>;
}

function SubirLista({ insumos, de, proveedores, hoy, bien }: { insumos: InsumoCot[]; de: Map<string, Cotizacion[]>; proveedores: string[]; hoy: string; bien: Bien }) {
  const [prov, setProv] = useState(""), [iva, setIva] = useState(false), [fecha, setFecha] = useState(hoy), [vence, setVence] = useState(""), [filas, setFilas] = useState<Record<string, string>[] | null>(null);
  const [marcas, setMarcas] = useState<Record<string, boolean>>({}), [ocupado, setOcupado] = useState(false), [error, setError] = useState<Aviso | null>(null);
  const x = useMemo(() => { if (!filas) return null; try { return { ...porLista(insumos, filas, iva), fallo: "" }; } catch (e) { return { cambios: [], mismos: [], iguales: 0, vacios: 0, faltan: [], problemas: [], fallo: e instanceof Error ? e.message : "No se pudo leer la lista." }; } }, [filas, insumos, iva]);
  const fijos = useMemo(() => new Map(insumos.map(i => [i.id, i.fijo])), [insumos]);
  const todos = useMemo(() => x ? [...x.cambios, ...x.mismos].map(c => { const precio = porUnidad(c.capturado!, 1, iva); return { ...c, nuevo: precio, queda: alAgregar(de.get(c.id) ?? [], fijos.get(c.id) ?? null, { proveedor: prov, precio, vence: vence || null, fecha }, hoy) }; }) : [], [x, fijos, de, iva, prov, vence, fecha, hoy]);
  const marcado = (c: { id: string; aviso?: string }) => marcas[c.id] ?? !c.aviso, elegidos = todos.filter(marcado), cambian = elegidos.filter(c => c.queda && c.queda.precio !== c.precio).length;
  async function elegir(f?: File) {
    setError(null); setFilas(null); setMarcas({}); if (!f) return;
    try { setFilas(await leerArchivo(f)); } catch (e) { setError({ error: e instanceof Error ? e.message : "No se pudo leer el archivo.", ayuda: "Debe ser .xlsx o .csv, con los encabezados en la primera fila." }); }
  }
  async function guardar() {
    setOcupado(true); setError(null);
    try { const r = await guardarCotizaciones({ proveedor: prov, fecha, vence: vence || null, con_iva: iva, nota: "", filas: elegidos.map(c => ({ insumo_id: c.id, capturado: c.capturado!, contenido: 1, presentacion: "" })) }); if (r.ok) bien(`${(r.guardadas ?? elegidos.length) === 1 ? "Se guardó" : "Se guardaron"} ${cuantos(r.guardadas ?? elegidos.length, "precio", "precios")} de ${prov.trim()}.`, r); else setError(r); }
    catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  const mala = !!vence && vence < fecha;
  return <section className="bg-white border-2 border-navy rounded-md p-4 space-y-4 text-sm"><div><h2 className="font-bold text-lg">Subir la lista de un proveedor</h2><p>Sirve la que descargaste aquí o una suya que tenga las columnas <b>precio</b> y <b>clave</b> o <b>descripcion</b>. El precio debe ser por la unidad de tu catálogo. Lo que venga vacío no se guarda.</p></div>
    <div className="grid sm:grid-cols-3 gap-3"><label>Proveedor<input className="inp" list="proveedores" value={prov} onChange={e => setProv(e.target.value)} maxLength={120} placeholder={proveedores[0] ?? "Ej. Casa de materiales López"} /></label>
      <label>Fecha de la cotización<input className="inp" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></label><label>Vence <span className="text-slate-600">(opcional)</span><input className="inp" type="date" value={vence} min={fecha} onChange={e => setVence(e.target.value)} /></label></div>
    <label className="flex items-center gap-2"><input type="checkbox" checked={iva} onChange={e => { setIva(e.target.checked); setMarcas({}); }} />Los precios ya incluyen IVA</label>
    <label className="block">Archivo de Excel o CSV<input type="file" accept=".xlsx,.csv" onChange={e => elegir(e.target.files?.[0])} className="block mt-1" /></label>
    {error && <Fallo e={error} />}{x?.fallo && <Fallo e={{ error: x.fallo }} />}
    {x && !x.fallo && (!todos.length ? <p>No encontré precios de tus materiales en la lista.</p> : <>
      <p><b>{elegidos.length}</b> de {todos.length} precios se van a guardar y <b>{cambian}</b> {cambian === 1 ? "cambia el precio en uso" : "cambian el precio en uso"}. Los demás quedan para comparar.{x.cambios.some(c => c.aviso) && " Los que se ven raros salen desmarcados: márcalos solo si son correctos."}</p>
      <div className="overflow-auto max-h-[28rem] border border-line"><table className="w-full min-w-[44rem]"><thead className="sticky top-0 bg-white"><tr><th className="th" /><th className="th">Material</th><th className="th">Unidad</th><th className="th text-right">Precio en uso</th><th className="th text-right">Cotizado, sin IVA</th><th className="th">Qué pasa</th></tr></thead>
        <tbody>{todos.slice(0, 300).map(c => <tr key={c.id} className={`align-top ${c.aviso ? "bg-amber-50" : ""} ${marcado(c) ? "" : "text-slate-500"}`}><td className="td pl-2"><input type="checkbox" aria-label={`Guardar ${c.clave}`} checked={marcado(c)} onChange={e => setMarcas({ ...marcas, [c.id]: e.target.checked })} /></td>
          <td className="td"><b>{c.clave}</b> {c.descripcion}{c.enLista && <div className="text-xs text-slate-600">En la lista: {c.enLista}</div>}{c.aviso && <div className="text-xs text-amber-900 flex gap-1 mt-0.5"><IconAlert className="shrink-0 w-4 h-4" />{c.aviso}</div>}</td>
          <td className="td">{c.unidad}</td><td className="td text-right">{dinero(c.precio)}</td><td className="td text-right font-medium">{dinero(c.nuevo)}</td><td className="td">{!marcado(c) ? "No se guarda" : c.queda && c.queda.precio !== c.precio ? `Cambia a ${dinero(c.queda.precio)}` : "Queda para comparar"}</td></tr>)}</tbody></table></div>
      {todos.length > 300 && <p className="text-slate-600">Se muestran los primeros 300; los demás también se guardan.</p>}</>)}
    {!!x?.problemas.length && <details><summary className="cursor-pointer text-red-700">{cuantos(x.problemas.length, "fila con problema", "filas con problema")} (no se guardan)</summary><ul className="list-disc pl-5 max-h-48 overflow-y-auto">{x.problemas.slice(0, 200).map((t, k) => <li key={k}>{t}</li>)}</ul></details>}
    {!!x?.faltan.length && <details><summary className="cursor-pointer">{cuantos(x.faltan.length, "producto no está", "productos no están")} en estos materiales</summary><ul className="list-disc pl-5 max-h-48 overflow-y-auto">{x.faltan.slice(0, 200).map(t => <li key={t.fila}>Fila {t.fila}: {t.texto}</li>)}</ul></details>}
    <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn" disabled={ocupado || !prov.trim() || !fecha || mala || !elegidos.length} onClick={guardar}>{ocupado ? <Espera>Guardando…</Espera> : `Guardar ${cuantos(elegidos.length, "precio", "precios")} y actualizar`}</button>{mala ? <span className="text-red-700">Vence antes de la fecha de la cotización.</span> : !prov.trim() && filas && <span className="text-slate-600">Escribe el proveedor.</span>}</div>
  </section>;
}
