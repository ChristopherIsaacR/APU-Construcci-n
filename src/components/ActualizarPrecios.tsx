"use client";
import { Espera } from "./Espera";
import { useMemo, useRef, useState } from "react";
import { aplicarPrecios, deshacerPrecios } from "@/app/actions";
import { csvTexto, mxn, TIPOS } from "@/lib/fmt";
import { leerArchivo, normaliza } from "@/lib/importar";
import { porLista, porPorcentaje, type InsumoPrecio } from "@/lib/precios";
import { IconAlert, IconCheck, IconDown } from "./icons";

const MAX_VISTA = 300;
const precios = (n: number) => `${n} ${n === 1 ? "precio" : "precios"}`;
type Aviso = { error: string; ayuda?: string };
const SIN_CONEXION: Aviso = { error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y recarga la página. En «Últimas actualizaciones» verás si el cambio se alcanzó a guardar." };
const precio = (v: number) => v > 0 && v < 1 ? `$${v}` : mxn(v); // $0.0125 no debe verse como $0.01
const signo = (v: number) => `${v > 0 ? "+" : ""}${v.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %`;
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;

export function ActualizarPrecios({ insumos }: { insumos: InsumoPrecio[] }) {
  const [modo, setModo] = useState<"pct" | "lista">("pct");
  const [tipo, setTipo] = useState("material"), [busca, setBusca] = useState(""), [pct, setPct] = useState("");
  const [archivo, setArchivo] = useState<{ nombre: string; filas: Record<string, string>[] } | null>(null), [iva, setIva] = useState(false);
  const [marcas, setMarcas] = useState<Record<string, boolean>>({}); // lo que el usuario marcó o desmarcó a mano
  const [error, setError] = useState<Aviso | null>(null), [listo, setListo] = useState(""), [ocupado, setOcupado] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const limpiar = () => { setMarcas({}); setError(null); setListo(""); };

  const p = Number(pct), pctValido = pct.trim() !== "" && p >= -90 && p <= 500 && p !== 0;
  const r = useMemo(() => {
    const vacio = { cambios: [] as ReturnType<typeof porPorcentaje>, mismos: [] as ReturnType<typeof porPorcentaje>, iguales: 0, vacios: 0, faltan: [] as { fila: number; texto: string }[], problemas: [] as string[], fallo: "" };
    if (modo === "pct") {
      if (!pctValido) return vacio;
      const q = normaliza(busca);
      return { ...vacio, cambios: porPorcentaje(insumos.filter(i => (!tipo || i.tipo === tipo) && (!q || normaliza(`${i.clave} ${i.descripcion}`).includes(q))), p) };
    }
    if (!archivo) return vacio;
    try { return { ...vacio, ...porLista(insumos, archivo.filas, iva) }; }
    catch (e) { return { ...vacio, fallo: e instanceof Error ? e.message : "No se pudo leer la lista." }; }
  }, [modo, insumos, tipo, busca, p, pctValido, archivo, iva]);

  const marcado = (c: { id: string; aviso?: string }) => marcas[c.id] ?? !c.aviso;
  const elegidos = r.cambios.filter(marcado), porRevisar = r.cambios.filter(c => c.aviso).length;
  const hayVista = modo === "pct" ? pctValido : !!archivo && !r.fallo;
  const motivo = (modo === "pct" ? `${tipo ? TIPOS[tipo] : "Todos los insumos"}${busca.trim() ? ` con "${busca.trim()}"` : ""} ${signo(p)}` : `Lista: ${archivo?.nombre ?? ""}${iva ? " (sin IVA)" : ""}`).slice(0, 200);

  async function elegir(f?: File) {
    limpiar(); setArchivo(null); if (!f) return;
    try { setArchivo({ nombre: f.name, filas: await leerArchivo(f) }); }
    catch (e) { setError({ error: e instanceof Error ? e.message : "No se pudo leer el archivo.", ayuda: "Debe ser .xlsx o .csv, con los encabezados en la primera fila." }); }
  }
  function descargar() {
    const filas = [["clave", "descripcion", "unidad", "precio_actual", "precio_nuevo"].map(csvTexto),
      ...insumos.filter(i => !tipo || i.tipo === tipo).map(i => [csvTexto(i.clave), csvTexto(i.descripcion), csvTexto(i.unidad), String(i.precio), ""])];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + filas.map(f => f.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "lista-de-precios.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function aplicar() {
    dlg.current?.close(); setOcupado(true); setError(null); setListo("");
    try {
      const x = await aplicarPrecios(motivo, elegidos.map(c => ({ id: c.id, antes: c.precio, despues: c.nuevo })));
      if (!x.ok) { setError(x); return; }
      setListo(`Listo: actualicé ${precios(x.n)}. Las matrices y los presupuestos abiertos ya usan los nuevos.`);
      setPct(""); setArchivo(null); setMarcas({}); if (input.current) input.current.value = "";
    } catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  const selectTipo = <label className="text-sm">{modo === "pct" ? "¿Qué insumos?" : "¿Cuáles descargar?"}<select value={tipo} onChange={e => { limpiar(); setTipo(e.target.value); }} className="inp">
    <option value="">Todos</option>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;

  return <section className="bg-white border border-line rounded-md p-4 space-y-5">
    <fieldset className="space-y-2"><legend className="font-bold mb-2">1. ¿Cómo quieres actualizarlos?</legend>
      <div className="grid sm:grid-cols-2 gap-2">{([["pct", "Subir o bajar un porcentaje", "Ej. todos los materiales suben 5 %."], ["lista", "Usar una lista de precios", "Un Excel o CSV con los precios nuevos, por ejemplo el de un proveedor."]] as const).map(([v, t, d]) =>
        <label key={v} className={`border rounded-md p-3 flex items-start gap-2 cursor-pointer ${modo === v ? "border-navy bg-paper" : "border-line"}`}>
          <input type="radio" name="modo" checked={modo === v} onChange={() => { limpiar(); setModo(v); }} className="mt-1" /><span><b>{t}</b><span className="block text-sm text-slate-600">{d}</span></span></label>)}</div></fieldset>

    <div className="space-y-2"><h2 className="font-bold">2. {modo === "pct" ? "Elige los insumos y el porcentaje" : "Sube la lista"}</h2>
      {modo === "pct" ? <><div className="grid sm:grid-cols-3 gap-3">{selectTipo}
        <label className="text-sm">Solo los que digan <span className="text-slate-600">(opcional)</span><input value={busca} onChange={e => { limpiar(); setBusca(e.target.value); }} maxLength={80} className="inp" placeholder="Ej. cemento" /></label>
        <label className="text-sm">Porcentaje<input type="number" step="0.1" min="-90" max="500" value={pct} onChange={e => { limpiar(); setPct(e.target.value); }} className="inp" placeholder="5 sube, -5 baja" /></label></div>
        {pct.trim() !== "" && !pctValido && <p className="text-sm text-red-700">{p === 0 ? "Con 0 % no cambia nada." : "Escribe un porcentaje entre -90 y 500."}</p>}
        {(tipo === "mano_obra" || tipo === "") && <p className="text-sm text-slate-600">En mano de obra cambia el salario base; el FSR se queda igual.</p>}</>
      : <><p className="text-sm">El archivo necesita la columna <b>precio</b> y la columna <b>clave</b> (la de tu catálogo) o <b>descripcion</b>. Lo más fácil es descargar tu lista, llenar <b>precio_nuevo</b> y subirla aquí. Lo que dejes vacío no cambia.</p>
        <div className="flex flex-wrap items-end gap-3">{selectTipo}<button type="button" className="btn2" onClick={descargar}><IconDown />Descargar mi lista para llenarla</button></div>
        <label className="block text-sm">Lista con los precios nuevos<input ref={input} type="file" accept=".xlsx,.csv" onChange={e => elegir(e.target.files?.[0])} className="block mt-1" /></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={iva} onChange={e => { limpiar(); setIva(e.target.checked); }} className="mt-1" />
          <span><b>Los precios de la lista ya incluyen IVA.</b> Se les quita el 16 %, porque en las matrices los precios van sin IVA.</span></label></>}
      {r.fallo && <Fallo e={{ error: r.fallo }} />}</div>

    {listo && <p role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex gap-2"><span className="text-green-700 shrink-0"><IconCheck /></span>{listo} Si fue un error, puedes deshacerlo abajo.</p>}
    {error && <Fallo e={error} />}

    {hayVista && <div className="space-y-3"><h2 className="font-bold">3. Revisa cómo quedarían</h2>
      <p className="text-sm">{r.cambios.length ? <><b>{elegidos.length}</b> de {r.cambios.length} precios van a cambiar. Desmarca los que no quieras.</> : "Ningún precio cambiaría."}
        {r.iguales > 0 && ` ${r.iguales} ya ${r.iguales === 1 ? "tiene" : "tienen"} ese precio.`}{r.vacios > 0 && ` ${r.vacios} ${r.vacios === 1 ? "venía sin precio nuevo y se queda" : "venían sin precio nuevo y se quedan"} igual.`}</p>
      {porRevisar > 0 && <p className="text-sm border-l-4 border-amber-500 bg-amber-50 p-2"><b>{porRevisar === 1 ? "1 se ve raro y sale desmarcado." : `${porRevisar} se ven raros y salen desmarcados.`}</b> {porRevisar === 1 ? "Aparece hasta arriba: márcalo" : "Aparecen hasta arriba: márcalos"} solo si el precio es correcto.</p>}
      {r.cambios.length > 0 && <div className="overflow-auto max-h-[28rem] border border-line"><table className="w-full min-w-[44rem] text-sm">
        <thead className="sticky top-0 bg-white"><tr><th className="th pl-2"><input type="checkbox" aria-label="Marcar todos" checked={elegidos.length > 0 && r.cambios.every(c => c.aviso || marcado(c))}
          onChange={e => setMarcas(Object.fromEntries(r.cambios.map(c => [c.id, e.target.checked && (!c.aviso || marcado(c))])))} /></th>
          <th className="th">Clave</th><th className="th">Insumo</th><th className="th">Unidad</th><th className="th text-right">Precio actual</th><th className="th text-right">Precio nuevo</th><th className="th text-right">Cambio</th></tr></thead>
        <tbody>{r.cambios.slice(0, MAX_VISTA).map(c => <tr key={c.id} className={`align-top ${c.aviso ? "bg-amber-50" : ""} ${marcado(c) ? "" : "text-slate-500"}`}>
          <td className="td pl-2"><input type="checkbox" aria-label={`Cambiar ${c.clave}`} checked={marcado(c)} onChange={e => setMarcas({ ...marcas, [c.id]: e.target.checked })} /></td>
          <td className="td whitespace-nowrap">{c.clave}</td><td className="td">{c.descripcion}{c.enLista && <div className="text-xs text-slate-600">En la lista: {c.enLista}</div>}
            {c.aviso && <div className="text-xs text-amber-900 flex gap-1 mt-0.5"><IconAlert className="shrink-0 w-4 h-4" />{c.aviso}</div>}</td>
          <td className="td">{c.unidad}</td><td className="td text-right">{precio(c.precio)}</td><td className="td text-right font-medium">{precio(c.nuevo)}</td>
          <td className="td text-right whitespace-nowrap">{c.pct === null ? "nuevo" : signo(c.pct)}</td></tr>)}</tbody></table></div>}
      {r.cambios.length > MAX_VISTA && <p className="text-sm text-slate-600">Se muestran los primeros {MAX_VISTA}; los demás también se aplican. Los raros siempre salen primero.</p>}
      {r.problemas.length > 0 && <details className="text-sm"><summary className="cursor-pointer text-red-700">{r.problemas.length === 1 ? "1 fila con problema (no se aplica)" : `${r.problemas.length} filas con problemas (no se aplican)`}</summary><ul className="list-disc pl-5 max-h-48 overflow-y-auto">{r.problemas.slice(0, 200).map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
      {r.faltan.length > 0 && <details className="text-sm"><summary className="cursor-pointer">{r.faltan.length === 1 ? "1 producto de la lista no está" : `${r.faltan.length} productos de la lista no están`} en tu catálogo</summary>
        <p className="text-slate-600">No se agregan aquí. Si los necesitas, dalos de alta en Insumos o en Importar.</p><ul className="list-disc pl-5 max-h-48 overflow-y-auto">{r.faltan.slice(0, 200).map(x => <li key={x.fila}>Fila {x.fila}: {x.texto}</li>)}</ul></details>}
      <button type="button" className="btn" disabled={!elegidos.length || ocupado} onClick={() => dlg.current?.showModal()}>{ocupado ? <Espera>Actualizando…</Espera> : `Actualizar ${precios(elegidos.length)}`}</button>
    </div>}

    <dialog ref={dlg} className="dlg" aria-labelledby="confirmar-precios"><div className="p-5 space-y-4 max-w-md">
      <h2 id="confirmar-precios" className="font-bold text-lg">¿Actualizar {precios(elegidos.length)}?</h2>
      <p className="text-sm">{motivo}</p>
      <p className="text-sm text-slate-600">Se recalculan las matrices y los presupuestos abiertos. Los marcados como entregados no cambian. Puedes deshacerlo después en «Últimas actualizaciones».</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" onClick={aplicar}>Sí, actualizar</button></div></div></dialog>
  </section>;
}

export function Deshacer({ id, motivo }: { id: string; motivo: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<Aviso | null>(null);
  async function si() {
    setOcupado(true); setError(null);
    try { const x = await deshacerPrecios(id); if (x.ok) dlg.current?.close(); else setError(x); }
    catch { setError(SIN_CONEXION); } finally { setOcupado(false); }
  }
  return <><button type="button" className="btn2" onClick={() => dlg.current?.showModal()}>Deshacer</button>
    <dialog ref={dlg} className="dlg text-left text-ink" aria-label="Deshacer actualización"><div className="p-5 space-y-4 max-w-md">
      <h2 className="font-bold text-lg">¿Regresar los precios anteriores?</h2><p className="text-sm">{motivo}</p>
      <p className="text-sm text-slate-600">Si después cambiaste algún precio a mano, ese se queda como lo dejaste.</p>
      {error && <Fallo e={error} />}
      <div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={() => dlg.current?.close()} autoFocus>Cancelar</button><button type="button" className="btn" disabled={ocupado} onClick={si}>{ocupado ? <Espera>Deshaciendo…</Espera> : "Sí, deshacer"}</button></div></div></dialog></>;
}
