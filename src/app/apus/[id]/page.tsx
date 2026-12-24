import { todas } from "@/lib/explosion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { actualizarLinea, actualizarPct, duplicarApu, editarApu, usoIA } from "../../actions";
import { AgregarLinea } from "@/components/AgregarLinea";
import { GenerarConIA } from "@/components/GenerarConIA";
import { IconCheck, IconCopy, IconEdit, IconX } from "@/components/icons";
import { DelBtn } from "@/components/DelBtn";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { cargarMembretes } from "@/lib/membretes";
import { mxn, TIPOS_APU } from "@/lib/fmt";
import { cargarAnalisis, GRUPOS, SOBRE } from "@/lib/analisis";

export const maxDuration = 60; // la propuesta con IA puede tardar
const n4 = (v: number) => Number(v.toFixed(4)).toString();

export default async function ApuDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; editar?: string }> }) {
  const { id } = await params;
  const { error, editar } = await searchParams;
  const { sb, canWrite } = await ctx();
  const [membretes, ins, { data: subs }] = await Promise.all([
    cargarMembretes(sb),
    todas<any>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,precio,tipo,fsr").order("clave").order("id").range(a, b)),
    sb.from("apus").select("id,clave,descripcion,unidad,tipo").in("tipo", ["basico", "cuadrilla"]).neq("id", id).order("clave").limit(500)]);
  // También se calcula el costo directo de los básicos/cuadrillas que se pueden agregar
  const an = await cargarAnalisis(sb, id, (subs ?? []).map(s => s.id));
  if (!an) notFound();
  const { a, lineas, sub, subCd, herr, seg, factor, esConcepto } = an;
  const cd = { data: an.cd }, pu = { data: an.pu };
  const SOBRE_PCT = SOBRE.map(([k, t]) => [k, `${t} %`] as const);
  const esCuadrilla = a.tipo === "cuadrilla";
  const opciones = [...ins.filter((i: any) => !esCuadrilla || i.tipo === "mano_obra").map((i: any) => ({ ...i, precio: Number(i.precio) * (i.tipo === "mano_obra" ? Number(i.fsr ?? 1) : 1), esMatriz: false })),
    ...(esCuadrilla ? [] : (subs ?? []).map(s => ({ ...s, precio: subCd[s.id] ?? 0, esMatriz: true })))];

  return (<div className="space-y-5">
    {canWrite && editar ?
      <form action={editarApu} className="bg-white border border-line p-3 grid sm:grid-cols-6 gap-2 items-end"><input type="hidden" name="id" value={id} />
        <label className="text-sm">Tipo<select name="tipo" defaultValue={a.tipo ?? "concepto"} className="inp">{Object.entries(TIPOS_APU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm">Clave<input name="clave" defaultValue={a.clave} className="inp" required maxLength={40} /></label>
        <label className="text-sm sm:col-span-2">Descripción<textarea name="descripcion" defaultValue={a.descripcion} rows={a.descripcion.length > 80 ? 4 : 1} className="inp" required maxLength={3000} /></label>
        <label className="text-sm">Unidad<input name="unidad" defaultValue={a.unidad} className="inp" required maxLength={20} /></label>
        <div className="flex gap-1"><button className="btn inline-flex items-center gap-1.5" title="Guardar cambios"><IconCheck />Guardar</button>
          <Link href={`/apus/${id}`} className="icon-btn" title="Cancelar" aria-label="Cancelar"><IconX /></Link></div>
        {lineas.length > 0 && <p className="sm:col-span-6 text-sm text-slate-600">Si cambias la unidad, revisa las cantidades: están capturadas por {a.unidad}.</p>}
      </form> :
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className={a.descripcion.length > 150 ? "text-lg font-bold" : "text-2xl font-bold"}>{a.clave} · {a.descripcion} <span className="font-normal">({a.unidad})</span>
        <span className="ml-2 align-middle text-xs font-medium uppercase tracking-wide bg-paper border border-line px-2 py-0.5 rounded-sm">{TIPOS_APU[a.tipo] ?? "Concepto"}</span>
        {canWrite && <Link href={`/apus/${id}?editar=1`} className="icon-btn ml-1 align-middle" title="Editar clave, descripción, unidad y tipo" aria-label="Editar datos de la matriz"><IconEdit /></Link>}</h1>
      <div className="flex flex-wrap gap-2">
        <ElegirEmpresa href={`/apus/${id}/imprimir`} texto="Tarjeta PDF" membretes={membretes} />
        {canWrite && <form action={duplicarApu}><input type="hidden" name="id" value={id} /><button className="btn2" title="Crear una copia con los mismos insumos y porcentajes"><IconCopy />Duplicar matriz</button></form>}</div></div>}
    {!esConcepto && <p className="text-sm text-slate-600">{a.tipo === "cuadrilla" ? "Cuadrilla: agrega los trabajadores que la forman con su cantidad por jornada (ej. 1 oficial, 1 peón, 0.1 cabo)." : "Matriz básica: se usa dentro de otras matrices."} Las otras matrices toman su <b>costo directo</b>, sin sobrecostos.</p>}
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {canWrite && <AgregarLinea apuId={id} apuUnidad={a.unidad} opciones={opciones as any} cuadrilla={esCuadrilla} />}
    {canWrite && <GenerarConIA apuId={id} apuUnidad={a.unidad} actuales={lineas.map(l => ({ clave: l.clave, esMatriz: l.esMatriz, cantidad: l.cantidad }))} uso={await usoIA()} />}

    {!lineas.length ? <p>Esta matriz no tiene insumos. Agrégalos arriba para calcular el costo directo.</p> :
    <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Clave</th><th className="th">Descripción</th><th className="th text-right">Cantidad por {a.unidad}</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th><th /></tr></thead>
      {GRUPOS.filter(([g]) => lineas.some(l => l.grupo === g)).map(([g, titulo]) => <tbody key={g}>
        <tr><td colSpan={6} className="pt-4 pb-1 font-bold text-sm uppercase tracking-wide">{titulo}</td></tr>
        {lineas.filter(l => l.grupo === g).map(l => <tr key={l.id}>
          <td className="td whitespace-nowrap">{l.clave}{l.esMatriz && <span className="ml-1 text-xs text-slate-600">({g === "mano_obra" ? "cuadrilla" : "básico"})</span>}</td>
          <td className="td">{l.descripcion}</td>
          <td className="td text-right">{canWrite ?
            <form action={actualizarLinea} className="flex items-center justify-end gap-1"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="apu_id" value={id} />
              <input name="cantidad" type="number" step="any" min="0" defaultValue={l.cantidad} className="inp w-28 text-right" required aria-label={`Cantidad de ${l.clave}`} />
              <span className="w-16 text-left text-sm text-slate-600">{l.unidad}/{a.unidad}</span><button className="icon-btn" title="Guardar cantidad" aria-label={`Guardar cantidad de ${l.clave}`}><IconCheck /></button></form>
            : <>{n4(l.cantidad)} {l.unidad}/{a.unidad}</>}
            {g === "mano_obra" && a.tipo !== "cuadrilla" && l.cantidad > 0 && <div className="text-xs text-slate-600">Rendimiento: {n4(1 / l.cantidad)} {a.unidad}/{l.unidad}</div>}</td>
          <td className="td text-right">{mxn(l.precio)}{l.fsr !== undefined && l.grupo === "mano_obra" && l.fsr !== 1 && <div className="text-xs text-slate-600" title="Salario base × factor de salario real">{mxn(l.base!)} × FSR {n4(l.fsr)}</div>}</td>
          <td className="td text-right">{mxn(l.cantidad * l.precio)}</td>
          <td className="td">{canWrite && <DelBtn tabla="apu_lines" id={l.id} volver={`/apus/${id}`} que={`${l.clave} de esta matriz`} />}</td></tr>)}
        <tr><td colSpan={4} className="py-1.5 text-right text-sm">Subtotal {titulo.toLowerCase()}</td><td className="py-1.5 text-right font-medium border-t border-ink">{mxn(sub(g))}</td><td /></tr>
      </tbody>)}
      <tfoot>
        {Number(a.herramienta_pct) > 0 && <tr><td colSpan={4} className="td text-right">Herramienta menor ({n4(Number(a.herramienta_pct))}% de mano de obra)</td><td className="td text-right">{mxn(herr)}</td><td /></tr>}
        {Number(a.seguridad_pct) > 0 && <tr><td colSpan={4} className="td text-right">Equipo de seguridad ({n4(Number(a.seguridad_pct))}% de mano de obra)</td><td className="td text-right">{mxn(seg)}</td><td /></tr>}
        <tr><td colSpan={4} className="pt-3 text-right font-bold">Costo directo</td><td className="pt-3 text-right font-bold">{mxn(cd.data)}</td><td /></tr>
      </tfoot></table></div>}

    {!esCuadrilla && <form action={actualizarPct} className="bg-white border border-line p-3 space-y-3"><input type="hidden" name="id" value={id} />
      <fieldset className="grid sm:grid-cols-4 gap-2 items-end"><legend className="font-bold text-sm mb-1">Cargos sobre la mano de obra</legend>
        <label className="text-sm">Herramienta menor %<input name="herramienta_pct" type="number" step="0.001" min="0" max="100" defaultValue={a.herramienta_pct} className="inp" disabled={!canWrite} title="Normalmente 3%" /></label>
        <label className="text-sm">Equipo de seguridad %<input name="seguridad_pct" type="number" step="0.001" min="0" max="100" defaultValue={a.seguridad_pct} className="inp" disabled={!canWrite} title="Normalmente 2%" /></label></fieldset>
      {esConcepto && <fieldset className="grid sm:grid-cols-4 gap-2 items-end"><legend className="font-bold text-sm mb-1">Sobrecostos</legend>
        {SOBRE_PCT.map(([k, t]) => <label key={k} className="text-sm">{t}<input name={k} type="number" step="0.001" min="0" max="100" defaultValue={a[k]} className="inp" disabled={!canWrite} /></label>)}</fieldset>}
      {canWrite && <button className="btn2">Guardar porcentajes</button>}</form>}

    <dl className="bg-white border-l-4 border-hard p-4 grid grid-cols-2 max-w-sm gap-y-1"><dt>Costo directo</dt><dd className="text-right">{mxn(cd.data)}</dd>
      {esConcepto && <><dt className="text-sm text-slate-600">Factor de sobrecosto</dt><dd className="text-right text-sm text-slate-600">× {factor.toFixed(4)}</dd>
        <dt className="font-bold">Precio unitario</dt><dd className="text-right font-bold text-xl">{mxn(pu.data)}</dd></>}</dl>
    {canWrite && <DelBtn tabla="apus" id={id} volver="/apus" texto="Eliminar matriz" que={`la matriz ${a.clave}`} />}</div>);
}
