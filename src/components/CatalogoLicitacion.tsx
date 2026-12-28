"use client";
import { Espera } from "./Espera";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { crearDesdeCatalogo, parecidasIA, type UsoIA } from "@/app/actions";
import { detectar, emparejar, leerCatalogo, letra, MAX_CONCEPTOS, mejorHoja, mismaUnidad, type Campo, type Formato, type MatrizCat } from "@/lib/catalogo";
import { tomarCatalogo } from "@/lib/catalogoPendiente";
import { leerHojas } from "@/lib/importar";
import { IconAlert, IconCheck } from "./icons";

type Aviso = { error: string; ayuda?: string };
type Hojas = { nombre: string; hojas: { sheet: string; data: unknown[][] }[] };
const VACIO: Formato = { encabezado: -1, cols: { clave: null, descripcion: null, unidad: null, cantidad: null } };
const CAMPOS: [Campo, string][] = [["clave", "Clave"], ["descripcion", "Descripción"], ["unidad", "Unidad"], ["cantidad", "Cantidad"]];
const PCTS = [["indirecto_pct", "Indirectos %"], ["financiamiento_pct", "Financiamiento %"], ["utilidad_pct", "Utilidad %"], ["cargos_pct", "Cargos adicionales %"], ["herramienta_pct", "Herramienta menor %"], ["seguridad_pct", "Equipo de seguridad %"]] as const;
const MAX_IA = 300;
const n4 = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: 4 });
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const Fallo = ({ e }: { e: Aviso }) => <div role="alert" className="border-l-4 border-red-700 bg-red-50 p-3 text-sm"><b className="text-red-800">{e.error}</b>{e.ayuda && <p>{e.ayuda}</p>}</div>;

// Catálogo del cliente → presupuesto con partidas y cantidades. Cada concepto usa una matriz que ya existe o crea una vacía.
export function CatalogoLicitacion({ matrices, uso: usoInicial }: { matrices: MatrizCat[]; uso: UsoIA }) {
  const r = useRouter(), campo = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<Hojas | null>(null), [hoja, setHoja] = useState(0), [formato, setFormato] = useState<Formato>(VACIO), [detectado, setDetectado] = useState(false);
  const [nombre, setNombre] = useState(""), [cliente, setCliente] = useState("");
  const [pct, setPct] = useState<Record<string, string>>({ indirecto_pct: "0", financiamiento_pct: "0", utilidad_pct: "0", cargos_pct: "0", herramienta_pct: "3", seguridad_pct: "2" });
  const [fuera, setFuera] = useState<Record<number, boolean>>({}); // conceptos desmarcados, por fila
  const [elegida, setElegida] = useState<Record<string, string>>({}); // grupo → id de matriz, o "" para crear una nueva
  const [ia, setIa] = useState<Record<string, MatrizCat>>({}), [msgIA, setMsgIA] = useState(""), [uso, setUso] = useState(usoInicial);
  const [estado, setEstado] = useState<"" | "leyendo" | "comparando" | "guardando">(""), [error, setError] = useState<Aviso | null>(null);

  const celdas = archivo?.hojas[hoja]?.data ?? [];
  const listas = formato.cols.descripcion !== null && formato.cols.unidad !== null && formato.cols.cantidad !== null;
  const cat = useMemo(() => (listas ? leerCatalogo(celdas, formato) : null), [celdas, formato, listas]);
  const destinos = useMemo(() => (cat && cat.conceptos.length <= MAX_CONCEPTOS ? emparejar(cat.conceptos, matrices) : []), [cat, matrices]);
  const porId = useMemo(() => new Map(matrices.map(m => [m.id, m])), [matrices]);
  const porClave = useMemo(() => new Map(matrices.map(m => [m.clave.toLowerCase(), m])), [matrices]);

  const reinicia = () => { setFuera({}); setElegida({}); setIa({}); setMsgIA(""); setError(null); };
  const usaHoja = (hs: Hojas["hojas"], i: number) => { reinicia(); setHoja(i); const f = detectar(hs[i]?.data ?? []); setDetectado(!!f); setFormato(f ?? VACIO); };
  async function elegir(f?: File) {
    reinicia(); setArchivo(null); if (!f) return;
    setEstado("leyendo");
    try {
      const hojas = (await leerHojas(f)).filter(h => h.data.length);
      if (!hojas.length) throw new Error("El archivo está vacío.");
      setArchivo({ nombre: f.name, hojas }); usaHoja(hojas, mejorHoja(hojas));
      setNombre(x => x || f.name.replace(/\.[^.]+$/, "").replace(/_/g, " ").slice(0, 200));
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      const nuestro = /^(El archivo|Es un Excel|Usa un archivo) /.test(m);
      setError({ error: nuestro ? m : "No se pudo leer el archivo.", ayuda: "Ábrelo en Excel, elige «Guardar como» y guárdalo como «Libro de Excel (.xlsx)». Si tiene contraseña, quítasela." });
    } finally { setEstado(""); }
  }
  // Lo que se eligió en «Nueva obra» llega ya cargado
  useEffect(() => {
    const p = tomarCatalogo(); if (!p) return;
    const d = new DataTransfer(); d.items.add(p.archivo); if (campo.current) campo.current.files = d.files; // que el campo muestre el nombre del archivo
    setNombre(p.nombre); setCliente(p.cliente); elegir(p.archivo);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiaFormato = (f: Formato) => { reinicia(); setFormato(f); };

  // Qué matriz usa cada concepto: la que eligió el usuario; si no, la idéntica; si no, una nueva
  const matrizDe = (i: number): MatrizCat | null => { const d = destinos[i], e = elegida[d.grupo]; return e === undefined ? d.matriz ?? null : porId.get(e) ?? null; };
  const opciones = (i: number) => {
    const d = destinos[i], c = cat!.conceptos[i], m = porClave.get(c.clave.toLowerCase());
    const mismaClave = c.clave && m?.tipo === "concepto" && mismaUnidad(m.unidad, c.unidad) ? m : undefined;
    return [...new Map([d.matriz, ia[d.grupo], mismaClave].filter(x => !!x).map(x => [x.id, x])).values()];
  };
  const incluidos = destinos.map((_, i) => i).filter(i => !fuera[cat!.conceptos[i].fila]);
  const gruposNuevos = new Map(incluidos.filter(i => !matrizDe(i)).map(i => [destinos[i].grupo, i]));
  const conMatriz = incluidos.filter(i => matrizDe(i)).length;
  const hayConceptos = matrices.some(m => m.tipo === "concepto"), ocupado = estado !== "";

  async function comparar() {
    const pendientes = [...gruposNuevos.values()].filter(i => elegida[destinos[i].grupo] === undefined).slice(0, MAX_IA);
    if (!pendientes.length) { setMsgIA("Todos los conceptos ya tienen una matriz asignada."); return; }
    setEstado("comparando"); setError(null); setMsgIA("");
    try {
      const x = await parecidasIA(pendientes.map(i => ({ descripcion: cat!.conceptos[i].descripcion, unidad: cat!.conceptos[i].unidad })));
      if (x.uso !== undefined) setUso(x.uso);
      if (!x.ok) { setError(x); return; }
      const nuevas = Object.fromEntries(x.parejas.filter(p => porId.has(p.matriz.id)).map(p => [destinos[pendientes[p.n]].grupo, p.matriz]));
      setIa(a => ({ ...a, ...nuevas })); setElegida(a => ({ ...a, ...Object.fromEntries(Object.entries(nuevas).map(([g, m]) => [g, m.id])) }));
      const n = Object.keys(nuevas).length;
      setMsgIA(n ? `La IA encontró ${cuantos(n, "concepto parecido", "conceptos parecidos")} a tus matrices. Están en amarillo: revisa que de verdad sean el mismo trabajo.` : "La IA no encontró matrices tuyas que sean el mismo trabajo. Se crearán nuevas.");
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Revisa tu internet y vuelve a intentarlo, o continúa sin esta ayuda." }); }
    finally { setEstado(""); }
  }
  async function crear() {
    if (!nombre.trim()) { setError({ error: "Falta el nombre de la obra.", ayuda: "Escríbelo en el paso 2." }); return; }
    const malo = PCTS.find(([k]) => pct[k].trim() === "" || !(Number(pct[k]) >= 0 && Number(pct[k]) <= 100));
    if (malo) { setError({ error: `El porcentaje de «${malo[1].replace(" %", "")}» no es válido.`, ayuda: "Escribe un número entre 0 y 100." }); return; }
    setEstado("guardando"); setError(null);
    try {
      const cs = cat!.conceptos, usadas = [...new Set(incluidos.map(i => cs[i].partida).filter(p => p !== null))].sort((a, b) => a - b);
      const x = await crearDesdeCatalogo({ nombre, cliente, pct: Object.fromEntries(PCTS.map(([k]) => [k, Number(pct[k])])) as Record<(typeof PCTS)[number][0], number>,
        partidas: usadas.map(p => cat!.partidas[p]),
        nuevas: [...gruposNuevos.values()].map(i => ({ clave: destinos[i].nueva, descripcion: cs[i].descripcion, unidad: cs[i].unidad })),
        conceptos: incluidos.map(i => { const m = matrizDe(i), p = cs[i].partida; return { ...(m ? { apu_id: m.id } : { clave: destinos[i].nueva }), cantidad: cs[i].cantidad, partida: p === null ? null : usadas.indexOf(p) + 1, clave_cliente: cs[i].clave.slice(0, 40), descripcion_cliente: cs[i].descripcion }; }) });
      if (!x.ok) { setError(x); setEstado(""); return; }
      r.push(`/proyectos/${x.id}`); // sigue ocupado hasta que cambia la página, para no crear dos
    } catch { setError({ error: "No hubo respuesta del servidor.", ayuda: "Antes de reintentar, revisa en «Obras» si ya se creó, para no duplicarlo." }); setEstado(""); }
  }

  const ancho = Math.min(40, celdas.slice(0, 60).reduce((m, f) => Math.max(m, f?.length ?? 0), 0));
  const muestra = (i: number) => { const f = formato.encabezado >= 0 ? celdas[formato.encabezado]?.[i] : celdas.slice(0, 60).map(x => x?.[i]).find(x => x != null && x !== ""); return f == null || f === "" ? "" : ` · ${String(f).slice(0, 30)}`; };

  return <div className="space-y-5">
    <section className="bg-white border border-line rounded-md p-4 space-y-3">
      <h2 className="font-bold">1. Sube el catálogo</h2>
      <p className="text-sm text-slate-600">Excel (.xlsx) o CSV, hasta 5 MB y {MAX_CONCEPTOS.toLocaleString("es-MX")} conceptos. Debe tener descripción, unidad y cantidad. No importa si trae carátula, partidas o subtotales.</p>
      <input ref={campo} type="file" accept=".xlsx,.xls,.csv" disabled={ocupado} onChange={e => elegir(e.target.files?.[0])} className="archivo" aria-label="Catálogo de conceptos" />
      {estado === "leyendo" && <p role="status" className="text-sm"><Espera>Leyendo el archivo…</Espera></p>}
      {archivo && archivo.hojas.length > 1 && <label className="block text-sm max-w-sm">Hoja del archivo<select className="inp" value={hoja} onChange={e => usaHoja(archivo.hojas, Number(e.target.value))}>
        {archivo.hojas.map((h, i) => <option key={i} value={i}>{h.sheet}</option>)}</select></label>}
      {archivo && <details open={!detectado || !cat?.conceptos.length} className="text-sm border border-line p-3"><summary className="cursor-pointer font-medium">
        {detectado ? "Columnas detectadas. Ábrelo si algo salió en el lugar equivocado" : "No reconocí las columnas: dime cuál es cada una"}</summary>
        <div className="grid sm:grid-cols-5 gap-2 mt-3">{CAMPOS.map(([k, t]) => <label key={k}>{t}{k === "clave" && <span className="text-slate-600"> (opcional)</span>}
          <select className="inp" value={formato.cols[k] ?? ""} onChange={e => cambiaFormato({ ...formato, cols: { ...formato.cols, [k]: e.target.value === "" ? null : Number(e.target.value) } })}>
            <option value="">{k === "clave" ? "No tiene" : "Elige…"}</option>{Array.from({ length: ancho }, (_, i) => <option key={i} value={i}>{letra(i)}{muestra(i)}</option>)}</select></label>)}
          <label>Fila de los títulos<input type="number" min={0} max={celdas.length} className="inp" value={formato.encabezado + 1} onChange={e => cambiaFormato({ ...formato, encabezado: Math.max(0, Math.min(celdas.length, Math.floor(Number(e.target.value) || 0))) - 1 })} /></label></div>
        <p className="text-slate-600 mt-2">Si el archivo no tiene títulos, pon 0 en la fila.</p></details>}
      {cat && !cat.conceptos.length && <Fallo e={{ error: "No encontré conceptos en esta hoja.", ayuda: "Un concepto es un renglón con descripción, unidad y cantidad. Revisa las columnas de arriba o elige otra hoja." }} />}
      {cat && cat.conceptos.length > MAX_CONCEPTOS && <Fallo e={{ error: `El catálogo tiene ${cat.conceptos.length} conceptos; el máximo es ${MAX_CONCEPTOS}.`, ayuda: "Divide el Excel en dos archivos y crea un presupuesto con cada uno." }} />}
    </section>

    {cat && destinos.length > 0 && <>
      <section className="bg-white border border-line rounded-md p-4 space-y-3">
        <h2 className="font-bold">2. Datos de la obra</h2>
        <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Nombre de la obra<input className="inp" value={nombre} onChange={e => setNombre(e.target.value)} maxLength={200} /></label>
          <label className="text-sm">Cliente <span className="text-slate-600">(opcional)</span><input className="inp" value={cliente} onChange={e => setCliente(e.target.value)} maxLength={200} /></label></div>
        {gruposNuevos.size > 0 && <fieldset className="space-y-1"><legend className="text-sm font-medium">Porcentajes para las matrices nuevas</legend>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">{PCTS.map(([k, t]) => <label key={k} className="text-sm flex flex-col justify-end">{t}<input type="number" min={0} max={100} step="0.001" className="inp" value={pct[k]} onChange={e => setPct({ ...pct, [k]: e.target.value })} /></label>)}</div>
          <p className="text-sm text-slate-600">Se ponen de una vez en todas las matrices nuevas. Después puedes cambiarlos en cada una.{!(Number(pct.indirecto_pct) > 0 || Number(pct.utilidad_pct) > 0) && <b className="text-amber-900"> Con indirectos y utilidad en 0, cobrarías solo el costo.</b>}</p></fieldset>}
      </section>

      <section className="bg-white border border-line rounded-md p-4 space-y-3">
        <h2 className="font-bold">3. Revisa los conceptos</h2>
        <p className="text-sm"><b>{cuantos(incluidos.length, "concepto", "conceptos")}</b> en {cuantos(cat.partidas.length, "partida", "partidas")}. {conMatriz > 0 && <>{conMatriz} {conMatriz === 1 ? "usa una matriz que ya tienes" : "usan matrices que ya tienes"}. </>}{gruposNuevos.size > 0 && <>Se {gruposNuevos.size === 1 ? "crea 1 matriz nueva, vacía" : `crean ${gruposNuevos.size} matrices nuevas, vacías`}: después les armas su análisis.</>} El presupuesto sale con las claves y descripciones del cliente, aunque uses otra matriz.</p>
        {cat.problemas.length > 0 && <details open className="text-sm border-l-4 border-red-700 bg-red-50 p-2"><summary className="cursor-pointer font-bold text-red-800">{cat.problemas.length === 1 ? "1 renglón no entra al presupuesto" : `${cat.problemas.length} renglones no entran al presupuesto`}</summary>
          <p>Corrígelos en el Excel y vuelve a subirlo.</p><ul className="list-disc pl-5 max-h-40 overflow-y-auto">{cat.problemas.slice(0, 200).map(p => <li key={p.fila}>Fila {p.fila}: {p.texto}</li>)}</ul></details>}

        {hayConceptos && gruposNuevos.size > 0 && <div className="bg-paper p-3 text-sm space-y-2">
          <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn2" onClick={comparar} disabled={ocupado || !!uso?.agotado}>{estado === "comparando" ? <Espera>Comparando… puede tardar un minuto</Espera> : "✦ Buscar matrices parecidas con IA"}</button>
            {uso && <span className="text-slate-600">{uso.agotado ? "Se agotó el uso gratuito de hoy." : `Gasta 1 de los ${uso.limite} usos de hoy (llevas ${uso.usadas}).`}</span>}</div>
          <p className="text-slate-600">Sirve si el cliente describe distinto un trabajo que ya tienes analizado. Se envían a la IA las descripciones de los conceptos{gruposNuevos.size > MAX_IA && ` (los primeros ${MAX_IA})`} y de tus matrices, no el nombre de la obra ni del cliente. La IA puede equivocarse.</p>
          {msgIA && <p role="status" className="font-medium">{msgIA}</p>}</div>}

        <div className="overflow-auto max-h-[36rem] border border-line"><table className="w-full min-w-[56rem] text-sm">
          <thead className="sticky top-0 bg-white z-10"><tr><th className="th pl-2"><span className="sr-only">Incluir</span></th><th className="th">Clave</th><th className="th">Concepto</th><th className="th">Unidad</th><th className="th text-right">Cantidad</th><th className="th w-72">Matriz</th></tr></thead>
          <tbody>{destinos.flatMap((d, i) => {
            const c = cat.conceptos[i], m = matrizDe(i), ops = opciones(i), dentro = !fuera[c.fila], deIA = !!m && ia[d.grupo]?.id === m.id;
            const titulo = i === 0 || cat.conceptos[i - 1].partida !== c.partida;
            return [titulo && <tr key={`p${c.fila}`} className="bg-paper"><td colSpan={6} className="p-2 font-bold">{c.partida === null ? "Sin partida" : cat.partidas[c.partida]}</td></tr>,
              <tr key={c.fila} className={`align-top ${!dentro ? "opacity-50" : deIA ? "bg-amber-50" : ""}`}>
                <td className="td pl-2"><input type="checkbox" checked={dentro} onChange={e => setFuera({ ...fuera, [c.fila]: !e.target.checked })} aria-label={`Incluir ${c.clave || c.descripcion.slice(0, 40)}`} /></td>
                <td className="td whitespace-nowrap">{c.clave || "—"}</td>
                <td className="td"><div className="line-clamp-3" title={c.descripcion}>{c.descripcion}</div>{c.aviso && <div className="text-xs text-amber-900 flex gap-1 mt-0.5"><IconAlert className="shrink-0 w-4 h-4" />{c.aviso}</div>}</td>
                <td className="td">{c.unidad}</td><td className="td text-right">{n4(c.cantidad)}</td>
                <td className="td">{ops.length ? <select className="inp" value={m?.id ?? ""} onChange={e => setElegida({ ...elegida, [d.grupo]: e.target.value })} aria-label={`Matriz de ${c.clave}`}>
                    {ops.map(o => <option key={o.id} value={o.id}>Usar {o.clave}</option>)}<option value="">Crear nueva: {d.nueva}</option></select> : <span className="text-slate-600">Nueva: {d.nueva}</span>}
                  {m && <div className="text-xs mt-0.5 line-clamp-3" title={m.descripcion}>{deIA && <b className="text-amber-900">Sugerida por la IA. </b>}{d.matriz?.id === m.id ? "Es idéntica a la que ya tienes." : m.descripcion}</div>}</td></tr>];
          })}</tbody></table></div>
      </section>

      {error && <Fallo e={error} />}
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn inline-flex items-center gap-1.5" onClick={crear} disabled={ocupado || !incluidos.length}><IconCheck />{estado === "guardando" ? <Espera>Creando…</Espera> : `Crear obra con ${cuantos(incluidos.length, "concepto", "conceptos")}`}</button>
        <span className="text-sm text-slate-600">Se guarda todo junto; si algo falla, no se guarda nada.</span></div>
    </>}
    {error && !destinos.length && <Fallo e={error} />}
  </div>;
}
