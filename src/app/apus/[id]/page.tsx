import Link, { Enviar } from "@/components/Navegacion";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { actualizarLinea, actualizarPct, duplicarApu, editarApu, usoIA } from "../../actions";
import { AgregarLinea } from "@/components/AgregarLinea";
import { GenerarConIA } from "@/components/GenerarConIA";
import { IconBack, IconCheck, IconCopy, IconEdit, IconX } from "@/components/icons";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { GuiaAbajo, GuiaArriba, guiaDe } from "@/components/GuiaPrecio";
import { DelBtn } from "@/components/DelBtn";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { cargarMembretes } from "@/lib/membretes";
import { mxn, TIPOS_APU } from "@/lib/fmt";
import { cargarAnalisis, GRUPOS, SOBRE } from "@/lib/analisis";

export const maxDuration = 60; // la propuesta con IA puede tardar
const n4 = (v: number) => Number(v.toFixed(4)).toString();

export default async function ApuDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; editar?: string; obra?: string }> }) {
  const { id } = await params;
  const { error, editar, obra: deObra } = await searchParams, obra = /^[0-9a-f-]{36}$/.test(deObra ?? "") ? deObra! : "", q = obra && `?obra=${obra}`; // obra: de cuál se viene, para regresar a ella
  const { sb, canWrite } = await ctx();
  const [membretes, { data: ins }, { data: subs }, ppto] = await Promise.all([
    cargarMembretes(sb),
    sb.from("insumos").select("id,clave,descripcion,unidad,precio,tipo,fsr").order("clave").limit(1000),
    sb.from("apus").select("id,clave,descripcion,unidad,tipo").in("tipo", ["basico", "cuadrilla"]).neq("id", id).order("clave").limit(500), obra ? cargarPresupuesto(sb, obra) : null]);
  const guia = ppto && !ppto.entrega ? guiaDe(ppto.conceptos, id) : null, g = guia && { ...guia, obra, nombre: ppto!.proyecto.nombre };
  // También se calcula el costo directo de los básicos/cuadrillas que se pueden agregar
  const an = await cargarAnalisis(sb, id, (subs ?? []).map(s => s.id));
  if (!an) notFound();
  const { a, lineas, sub, subCd, herr, seg, factor, esConcepto } = an;
  const cd = { data: an.cd }, pu = { data: an.pu };
  const SOBRE_PCT = SOBRE.map(([k, t]) => [k, `${t} %`] as const);
  const esCuadrilla = a.tipo === "cuadrilla";
  const opciones = [...(ins ?? []).filter((i: any) => !esCuadrilla || i.tipo === "mano_obra").map((i: any) => ({ ...i, precio: Number(i.precio) * (i.tipo === "mano_obra" ? Number(i.fsr ?? 1) : 1), esMatriz: false })),
    ...(esCuadrilla ? [] : (subs ?? []).map(s => ({ ...s, precio: subCd[s.id] ?? 0, esMatriz: true })))];

  const ia = canWrite && <GenerarConIA apuId={id} apuUnidad={a.unidad} actuales={lineas.map(l => ({ clave: l.clave, esMatriz: l.esMatriz, cantidad: l.cantidad }))} uso={await usoIA()} />;
  const empieza = canWrite && !lineas.length && !esCuadrilla;
  const sinGanancia = esConcepto && lineas.length > 0 && !(Number(a.utilidad_pct) > 0);

  return (<div className="space-y-5">
    {g ? <GuiaArriba g={g} /> : <p className="text-sm text-slate-600 -mb-3"><Link href={obra ? `/proyectos/${obra}` : "/apus"} className="inline-flex items-center gap-1.5 hover:underline"><IconBack />{obra ? "Volver a la obra" : "Todas las matrices"}</Link></p>}
    {canWrite && editar ?
      <form action={editarApu} className="bg-white border border-line rounded-md p-3 grid sm:grid-cols-6 gap-2 items-end"><input type="hidden" name="id" value={id} />
        <label className="text-sm">Tipo<select name="tipo" defaultValue={a.tipo ?? "concepto"} className="inp">{Object.entries(TIPOS_APU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm">Clave<input name="clave" defaultValue={a.clave} className="inp" required maxLength={40} /></label>
        <label className="text-sm sm:col-span-2">Descripción<textarea name="descripcion" defaultValue={a.descripcion} rows={a.descripcion.length > 80 ? 4 : 1} className="inp" required maxLength={3000} /></label>
        <label className="text-sm">Unidad<input name="unidad" defaultValue={a.unidad} className="inp" required maxLength={20} /></label>
        <div className="flex gap-1"><Enviar className="btn inline-flex items-center gap-1.5" title="Guardar cambios"><IconCheck />Guardar</Enviar>
          <Link href={`/apus/${id}${q}`} className="icon-btn" title="Cancelar" aria-label="Cancelar"><IconX /></Link></div>
        {lineas.length > 0 && <p className="sm:col-span-6 text-sm text-slate-600">Si cambias la unidad, revisa las cantidades: están capturadas por {a.unidad}.</p>}
      </form> :
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="min-w-0 flex-1 basis-80"><h1 className={a.descripcion.length > 150 ? "text-lg font-bold" : "text-2xl font-bold"}>{a.descripcion}
        {canWrite && <Link href={`/apus/${id}?editar=1${obra && `&obra=${obra}`}`} className="icon-btn ml-1 align-middle" title="Editar clave, descripción, unidad y tipo" aria-label="Editar datos de la matriz"><IconEdit /></Link>}</h1>
        <p className="text-sm text-slate-600">{TIPOS_APU[a.tipo] ?? "Concepto"} {a.clave} · se mide en {a.unidad}</p></div>
      <div className="flex flex-wrap gap-2">
        <ElegirEmpresa href={`/apus/${id}/imprimir`} texto="Tarjeta PDF" membretes={membretes} />
        {canWrite && <form action={duplicarApu}><input type="hidden" name="id" value={id} /><Enviar className="btn2" title="Crear una copia con los mismos insumos y porcentajes"><IconCopy />Duplicar matriz</Enviar></form>}</div></div>}
    {!esConcepto && <p className="text-sm text-slate-600">{a.tipo === "cuadrilla" ? "Cuadrilla: agrega los trabajadores que la forman con su cantidad por jornada (ej. 1 oficial, 1 peón, 0.1 cabo)." : "Matriz básica: se usa dentro de otras matrices."} Las otras matrices toman su <b>costo directo</b>, sin sobrecostos.</p>}
    {/* Sin nada agregado, los $0.00 parecen casillas para escribir: mejor se explica cómo sale el precio */}
    {empieza ? <section className="bg-white border border-line rounded-md p-4 space-y-3"><h2 className="text-lg font-bold text-navy">El precio sale solo, no se escribe</h2>
      <ol className="grid md:grid-cols-3 gap-4 text-sm">{[["Agrega lo que lleva", `Materiales, trabajadores y máquinas para hacer 1 ${a.unidad}.`], ["La app hace la suma", "Usa los precios que ya tienes en Insumos."], esConcepto ? ["Pon tu ganancia", "Y ya tienes cuánto cobrar."] : ["Listo", "Ya lo puedes usar en otros trabajos."]].map(([t, d], i) => <li key={t} className="flex gap-3"><span aria-hidden="true" className="paso paso-hecho">{i + 1}</span><span><b className="block">{t}</b><span className="text-slate-600">{d}</span></span></li>)}</ol></section>
    : <dl className="bg-white border border-line rounded-md px-4 py-3 flex flex-wrap items-end gap-x-10 gap-y-2">
      {esConcepto && <div><dt className="text-sm text-slate-600">Cobras por 1 {a.unidad} (precio unitario)</dt><dd className="font-bold text-2xl text-navy tabular-nums">{mxn(pu.data)}</dd></div>}
      <div><dt className="text-sm text-slate-600">Te cuesta (costo directo)</dt><dd className={`tabular-nums ${esConcepto ? "text-lg" : "font-bold text-2xl text-navy"}`}>{mxn(cd.data)}</dd></div>
      {esConcepto && <div title={`Factor de sobrecosto: × ${factor.toFixed(4)}`}><dt className="text-sm text-slate-600">Gastos y ganancia</dt><dd className="text-lg tabular-nums">{mxn(Number(pu.data) - Number(cd.data))}</dd></div>}</dl>}
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">{error.slice(0, 300)}</p>}
    {empieza && <h2 className="text-xl font-bold text-navy">¿Qué se necesita para hacer 1 {a.unidad}?</h2>}
    {empieza && ia}
    {empieza && <p className="font-medium">O agrégalo tú, uno por uno:</p>}
    {canWrite && <AgregarLinea apuId={id} apuUnidad={a.unidad} opciones={opciones as any} cuadrilla={esCuadrilla} />}
    {canWrite && (esCuadrilla || lineas.length > 0) && ia}

    {!lineas.length ? null :
    <div className="bg-white border border-line rounded-md px-3 pb-3 overflow-x-auto"><table className="w-full min-w-[44rem]"><thead><tr><th className="th">Clave</th><th className="th">Descripción</th><th className="th text-right">Cantidad por {a.unidad}</th><th className="th text-right">Precio</th><th className="th text-right">Importe</th><th /></tr></thead>
      {GRUPOS.filter(([g]) => lineas.some(l => l.grupo === g)).map(([g, titulo]) => <tbody key={g}>
        <tr><td colSpan={6} className="pt-4 pb-1 font-bold text-sm uppercase tracking-wide">{titulo}</td></tr>
        {lineas.filter(l => l.grupo === g).map(l => <tr key={l.id}>
          <td className="td whitespace-nowrap">{l.clave}{l.esMatriz && <span className="ml-1 text-xs text-slate-600">({g === "mano_obra" ? "cuadrilla" : "básico"})</span>}</td>
          <td className="td">{l.descripcion}</td>
          <td className="td text-right">{canWrite ?
            <form action={actualizarLinea} className="flex items-center justify-end gap-1"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="apu_id" value={id} />
              <input name="cantidad" type="number" step="any" min="0" defaultValue={l.cantidad} className="inp w-28 text-right" required aria-label={`Cantidad de ${l.clave}`} />
              <span className="w-16 text-left text-sm text-slate-600">{l.unidad}/{a.unidad}</span><Enviar className="icon-btn" title="Guardar cantidad" aria-label={`Guardar cantidad de ${l.clave}`}><IconCheck /></Enviar></form>
            : <>{n4(l.cantidad)} {l.unidad}/{a.unidad}</>}
            {g === "mano_obra" && a.tipo !== "cuadrilla" && l.cantidad > 0 && <div className="text-xs text-slate-600">Rendimiento: {n4(1 / l.cantidad)} {a.unidad}/{l.unidad}</div>}</td>
          <td className="td text-right">{mxn(l.precio)}{l.fsr !== undefined && l.grupo === "mano_obra" && l.fsr !== 1 && <div className="text-xs text-slate-600" title="Salario base × factor de salario real">{mxn(l.base!)} × FSR {n4(l.fsr)}</div>}</td>
          <td className="td text-right">{mxn(l.cantidad * l.precio)}</td>
          <td className="td">{canWrite && <DelBtn tabla="apu_lines" id={l.id} volver={`/apus/${id}${q}`} que={`${l.clave} de este trabajo`} />}</td></tr>)}
        <tr><td colSpan={4} className="py-1.5 text-right text-sm">Subtotal {titulo.toLowerCase()}</td><td className="py-1.5 text-right font-medium border-t border-navy">{mxn(sub(g))}</td><td /></tr>
      </tbody>)}
      <tfoot>
        {Number(a.herramienta_pct) > 0 && <tr><td colSpan={4} className="td text-right">Herramienta menor ({n4(Number(a.herramienta_pct))}% de mano de obra)</td><td className="td text-right">{mxn(herr)}</td><td /></tr>}
        {Number(a.seguridad_pct) > 0 && <tr><td colSpan={4} className="td text-right">Equipo de seguridad ({n4(Number(a.seguridad_pct))}% de mano de obra)</td><td className="td text-right">{mxn(seg)}</td><td /></tr>}
        <tr><td colSpan={4} className="pt-3 text-right font-bold">Costo directo</td><td className="pt-3 text-right font-bold">{mxn(cd.data)}</td><td /></tr>
      </tfoot></table></div>}

    {!esCuadrilla && <details open={sinGanancia} className="bg-white border border-line rounded-md p-3"><summary className="cursor-pointer font-bold">Gastos y ganancia <span className="font-normal text-sm text-slate-600">{esConcepto ? `(indirectos ${n4(Number(a.indirecto_pct))} %, utilidad ${n4(Number(a.utilidad_pct))} %)` : "(herramienta y seguridad)"}</span></summary>
      {sinGanancia && <p className="mt-2 border-l-4 border-amber-500 bg-amber-50 p-2 text-sm"><b>Falta tu ganancia.</b> Con utilidad en 0 % no ganas nada por este trabajo. Escribe tu porcentaje y guarda.</p>}
      <form action={actualizarPct} className="space-y-3 mt-3"><input type="hidden" name="id" value={id} />
      <fieldset className="grid sm:grid-cols-4 gap-2 items-end"><legend className="font-bold text-sm mb-1">Cargos sobre la mano de obra</legend>
        <label className="text-sm">Herramienta menor %<input name="herramienta_pct" type="number" step="0.001" min="0" max="100" defaultValue={a.herramienta_pct} className="inp" disabled={!canWrite} title="Normalmente 3%" /></label>
        <label className="text-sm">Equipo de seguridad %<input name="seguridad_pct" type="number" step="0.001" min="0" max="100" defaultValue={a.seguridad_pct} className="inp" disabled={!canWrite} title="Normalmente 2%" /></label></fieldset>
      {esConcepto && <fieldset className="grid sm:grid-cols-4 gap-2 items-end"><legend className="font-bold text-sm mb-1">Sobrecostos</legend>
        {SOBRE_PCT.map(([k, t]) => <label key={k} className="text-sm">{k === "utilidad_pct" ? <b>Tu ganancia (utilidad) %</b> : t}<input name={k} type="number" step="0.001" min="0" max="100" defaultValue={a[k]} className="inp" disabled={!canWrite} /></label>)}</fieldset>}
      {canWrite && <Enviar className="btn2">Guardar porcentajes</Enviar>}</form></details>}
    {g && <GuiaAbajo g={g} vacio={!lineas.length} sinGanancia={sinGanancia} />}

    {canWrite && <DelBtn tabla="apus" id={id} volver="/apus" texto="Eliminar matriz" que={`la matriz ${a.clave}`} />}</div>);
}
