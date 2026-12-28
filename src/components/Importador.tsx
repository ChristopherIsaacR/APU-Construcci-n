"use client";
import { Espera } from "./Espera";
import { useState } from "react";
import { importarInsumos, importarMatrices } from "@/app/actions";
import { campo, leerArchivo, numero, tipoInsumo, tipoMatriz } from "@/lib/importar";
import { TIPOS, TIPOS_APU } from "@/lib/fmt";

type Clase = "insumos" | "matrices";
type Fila = { datos: Record<string, unknown>; problema?: string };
type Resumen = { nuevos: number; actualizados: number; omitidos: number; errores: string[] };

// Convierte cada fila del archivo al formato que espera el servidor y marca los problemas que se ven antes de enviar
function preparar(clase: Clase, filas: Record<string, string>[]): Fila[] {
  return filas.map(r => {
    if (clase === "insumos") {
      const tipoTxt = campo(r, "tipo", "tipo_insumo", "familia");
      const d = { clave: campo(r, "clave", "codigo", "clave_insumo"), descripcion: campo(r, "descripcion", "concepto", "nombre"), unidad: campo(r, "unidad", "ud", "um"),
        tipo: tipoInsumo(tipoTxt), precio: numero(campo(r, "precio", "precio_unitario", "costo")), fsr: campo(r, "fsr", "factor_salario_real") };
      const problema = !d.clave ? "Falta la clave" : !d.descripcion ? "Falta la descripción" : !d.unidad ? "Falta la unidad"
        : !d.tipo ? `Tipo no reconocido: "${tipoTxt}"` : !(d.precio >= 0) ? "Precio inválido" : undefined;
      return { datos: d, problema };
    }
    const d = { matriz_clave: campo(r, "matriz_clave", "clave_matriz", "clave_concepto"), matriz_descripcion: campo(r, "matriz_descripcion", "descripcion_matriz", "descripcion_concepto", "concepto"),
      matriz_unidad: campo(r, "matriz_unidad", "unidad_matriz", "unidad_concepto"), matriz_tipo: tipoMatriz(campo(r, "matriz_tipo", "tipo_matriz")),
      clave: campo(r, "clave", "clave_insumo", "insumo"), cantidad: campo(r, "cantidad", "cant") };
    const problema = !d.matriz_clave ? "Falta la clave de la matriz" : !d.matriz_descripcion ? "Falta la descripción de la matriz" : !d.matriz_unidad ? "Falta la unidad de la matriz"
      : d.clave && !(numero(d.cantidad) >= 0) ? "Cantidad inválida" : undefined;
    return { datos: { ...d, cantidad: d.clave ? numero(d.cantidad) : "" }, problema };
  });
}

export function Importador({ clase }: { clase: Clase }) {
  const [filas, setFilas] = useState<Fila[] | null>(null), [archivo, setArchivo] = useState("");
  const [modo, setModo] = useState<"actualizar" | "saltar">("saltar"), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const buenas = filas?.filter(f => !f.problema) ?? [], malas = filas?.filter(f => f.problema) ?? [];
  const cols = clase === "insumos" ? ["clave", "descripcion", "unidad", "tipo", "precio", "fsr"] : ["matriz_clave", "matriz_descripcion", "matriz_unidad", "matriz_tipo", "clave", "cantidad"];
  const muestra = (k: string, v: unknown) => k === "tipo" ? TIPOS[String(v)] ?? "" : k === "matriz_tipo" ? TIPOS_APU[String(v)] : String(v ?? "");

  async function elegir(file?: File) {
    setFilas(null); setResumen(null); setError(""); if (!file) return;
    try { setArchivo(file.name); setFilas(preparar(clase, await leerArchivo(file))); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el archivo."); }
  }
  async function importar() {
    setOcupado(true); setError("");
    try {
      const datos = buenas.map(f => f.datos);
      setResumen(clase === "insumos" ? await importarInsumos(datos, modo) : await importarMatrices(datos, modo));
      setFilas(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Falló la importación."); }
    finally { setOcupado(false); }
  }

  return (<section className="bg-white border border-line rounded-md p-4 space-y-3">
    <h2 className="text-lg font-bold">{clase === "insumos" ? "Catálogo de insumos" : "Matrices de APU"}</h2>
    <p className="text-sm text-slate-600">{clase === "insumos"
      ? <>Columnas: <b>clave, descripcion, unidad, tipo, precio</b> y opcional <b>fsr</b>. Tipo: Material, Mano de obra, Maquinaria, Herramienta o Subcontrato.</>
      : <>Una fila por renglón: <b>matriz_clave, matriz_descripcion, matriz_unidad, matriz_tipo, clave, cantidad</b>. La <b>clave</b> puede ser un insumo, un básico o una cuadrilla; importa primero los insumos. matriz_tipo: Concepto, Básico o Cuadrilla.</>}
      {" "}<a className="underline" href={`/plantillas/${clase}.csv`} download>Descargar plantilla</a></p>
    <input type="file" accept=".xlsx,.csv" onChange={e => elegir(e.target.files?.[0])} className="text-sm" aria-label={`Archivo de ${clase}`} />
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800 text-sm">{error}</p>}
    {filas && <>
      <p className="text-sm"><b>{archivo}</b>: {buenas.length} filas listas{malas.length > 0 && <>, <span className="text-red-700">{malas.length} con problemas (no se importan)</span></>}.</p>
      <div className="overflow-x-auto max-h-80 border border-line"><table className="w-full text-sm"><thead className="sticky top-0 bg-white"><tr><th className="th">Fila</th>{cols.map(c => <th key={c} className="th">{c}</th>)}<th className="th">Problema</th></tr></thead>
        <tbody>{filas.slice(0, 200).map((f, i) => <tr key={i} className={f.problema ? "bg-red-50" : ""}><td className="td">{i + 2}</td>
          {cols.map(c => <td key={c} className="td">{muestra(c, f.datos[c])}</td>)}<td className="td text-red-700">{f.problema}</td></tr>)}</tbody></table></div>
      {filas.length > 200 && <p className="text-xs text-slate-600">Se muestran las primeras 200 filas.</p>}
      <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="sr-only">Si la clave ya existe</legend>
        <label className="inline-flex items-center gap-1"><input type="radio" checked={modo === "saltar"} onChange={() => setModo("saltar")} />Si la clave ya existe, dejarla como está</label>
        <label className="inline-flex items-center gap-1"><input type="radio" checked={modo === "actualizar"} onChange={() => setModo("actualizar")} />Si la clave ya existe, reemplazarla con el archivo</label></fieldset>
      <button className="btn" disabled={!buenas.length || ocupado} onClick={importar}>{ocupado ? <Espera>Importando…</Espera> : `Importar ${buenas.length} filas`}</button>
    </>}
    {resumen && <div className="border-l-4 border-navy bg-paper p-3 text-sm space-y-1" role="status">
      <p><b>{resumen.nuevos}</b> nuevos · <b>{resumen.actualizados}</b> actualizados · <b>{resumen.omitidos}</b> sin cambios (ya existían)</p>
      {resumen.errores.length > 0 && <><p className="text-red-700">{resumen.errores.length} avisos:</p>
        <ul className="list-disc pl-5 text-red-800 max-h-40 overflow-y-auto">{resumen.errores.slice(0, 100).map((e, i) => <li key={i}>{e}</li>)}</ul></>}
    </div>}
  </section>);
}
