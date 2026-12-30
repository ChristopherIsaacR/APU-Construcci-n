import { todas } from "@/lib/explosion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ctx } from "@/lib/org";
import { importeConLetra, mxn } from "@/lib/fmt";
import { cargarPresupuesto } from "@/lib/presupuesto";
import { actualizarConcepto, agregarConcepto, crearPartida, editarPartida, editarProyecto, moverPartida } from "../../actions";
import { DelBtn } from "@/components/DelBtn";
import { ElegirEmpresa } from "@/components/ElegirEmpresa";
import { cargarMembretes } from "@/lib/membretes";
import { fechaEntrega } from "@/lib/entrega";
import { Entregar } from "@/components/Entregar";
import { IconCheck, IconDown, IconEdit, IconPlus, IconUp, IconX } from "@/components/icons";

const n4 = (v: number) => Number(v.toFixed(4)).toString();
const fechaMx = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

export default async function ProyectoDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string; partida?: string; aviso?: string }> }) {
  const { id } = await params;
  const { editar, partida: editarPid, aviso } = await searchParams;
  const { sb, canWrite } = await ctx();
  const datos = await cargarPresupuesto(sb, id);
  if (!datos) notFound();
  const { proyecto: p, grupos, partidas, conceptos, subtotal, iva, total, entrega } = datos;
  const edita = canWrite && !entrega; // entregado = solo lectura
  const [apus, membretes, { data: previas }] = await Promise.all([
    todas<{ id: string; clave: string; descripcion: string; unidad: string }>((a, b) => sb.from("apus").select("id,clave,descripcion,unidad").eq("tipo", "concepto").order("clave").order("id").range(a, b)), cargarMembretes(sb),
    sb.from("entregas").select("id,created_at,total").eq("project_id", id).not("reabierto_at", "is", null).order("created_at", { ascending: false }).limit(10)]);
  const volver = `/proyectos/${id}`;
  const pendientes = [...new Map(conceptos.filter(c => !(c.pu > 0)).map(c => [c.apu_id, c])).values()];

  return <div className="space-y-5">
    {/* Encabezado y datos de la obra */}
    {edita && editar ?
      <form action={editarProyecto} className="bg-white border border-line p-3 grid sm:grid-cols-6 gap-2 items-end">
        <input type="hidden" name="id" value={id} />
        <label className="text-sm sm:col-span-3">Nombre de la obra<input name="nombre" defaultValue={p.nombre} className="inp" required maxLength={200} /></label>
        <label className="text-sm sm:col-span-3">Cliente<input name="cliente" defaultValue={p.cliente ?? ""} className="inp" maxLength={200} /></label>
        <label className="text-sm sm:col-span-3">Ubicación<input name="ubicacion" defaultValue={p.ubicacion ?? ""} className="inp" maxLength={300} /></label>
        <label className="text-sm sm:col-span-2">Fecha<input name="fecha" type="date" defaultValue={p.fecha} className="inp" required /></label>
        <label className="text-sm">IVA %<input name="iva_pct" type="number" step="0.01" min="0" max="100" defaultValue={p.iva_pct} className="inp" required /></label>
        <label className="text-sm sm:col-span-6">Notas y condiciones <span className="text-slate-600">(salen al final del PDF: vigencia, alcances, forma de pago…)</span>
          <textarea name="notas" defaultValue={p.notas ?? ""} rows={3} maxLength={3000} className="inp" placeholder="Ej. Precios vigentes 30 días. No incluye permisos ni licencias. Anticipo del 30 %." /></label>
        <div className="sm:col-span-6 flex gap-2"><button className="btn inline-flex items-center gap-1.5"><IconCheck />Guardar datos</button>
          <Link href={volver} className="btn2"><IconX />Cancelar</Link></div>
      </form> :
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{p.nombre}
          {edita && <Link href={`${volver}?editar=1`} className="icon-btn ml-1 align-middle" title="Editar nombre, cliente, fecha, IVA y notas" aria-label="Editar datos del presupuesto"><IconEdit /></Link>}</h1>
          <p className="text-sm text-slate-600">{[p.cliente && `Cliente: ${p.cliente}`, p.ubicacion, fechaMx(p.fecha)].filter(Boolean).join(" · ")}</p></div>
        <div className="flex flex-wrap gap-2">
          <ElegirEmpresa href={`${volver}/imprimir`} texto="Descargar PDF" membretes={membretes} principal />
          {conceptos.length > 0 && <Link className="btn2" href={`${volver}/hoja`}>Vista de hoja</Link>}
          {conceptos.length > 0 && <a className="btn2" href={`${volver}/excel`} title="El presupuesto en Excel, con fórmulas para que puedas ajustarlo"><IconDown />Descargar Excel</a>}
          {conceptos.length > 0 && <Link className="btn2" href={`${volver}/explosion`} title="Todo el material y la mano de obra que necesita la obra">Explosión de insumos</Link>}
          {conceptos.length > 0 && <Link className="btn2" href={`${volver}/programa`} title="Cuándo se hace cada parte de la obra y cuánto dinero se ejecuta por mes, quincena o semana">Programa de obra</Link>}
          {conceptos.length > 0 && <Link className="btn2" href={`${volver}/estimaciones`} title="Lo que le cobras al cliente conforme avanza la obra">Estimaciones</Link>}
          {edita && conceptos.length > 0 && <Link className="btn2" href={`${volver}/indirectos`} title="Calcula qué porcentaje cargar por la oficina, el residente y los gastos de la obra">Indirectos</Link>}
          <Link className="btn2" href="/proyectos">Volver a presupuestos</Link></div>
      </div>}

    {entrega ? <div role="status" className="border-l-4 border-green-700 bg-green-50 p-3 text-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-2 max-w-2xl"><span className="text-green-700 shrink-0 mt-0.5"><IconCheck /></span>
        <div><b className="text-green-900">Entregado el {fechaEntrega(entrega.created_at)}.</b> Sus precios están guardados: no cambian aunque actualices insumos o matrices. Para modificarlo, primero reábrelo.
          {aviso === "entregado" && <p className="mt-1 font-medium text-red-800">Tu último cambio no se guardó porque el presupuesto ya está entregado.</p>}</div></div>
      {canWrite && <Entregar id={id} reabrir total={mxn(total)} />}</div>
    : canWrite && conceptos.length > 0 && !editar && <div className="flex flex-wrap items-center gap-3 text-sm">
      <Entregar id={id} total={mxn(total)} enCero={conceptos.filter(c => !(c.importe > 0)).map(c => c.clave)} />
      <span className="text-slate-600">Úsalo al dárselo al cliente: guarda los precios de hoy para que ya no cambien.</span></div>}
    {!!previas?.length && <p className="text-sm text-slate-600">Entregas anteriores: {previas.map(x => `${fechaEntrega(x.created_at)} por ${mxn(x.total)}`).join(" · ")}</p>}

    {/* Conceptos en $0: normal al importar un catálogo; se van analizando uno por uno */}
    {edita && !editar && pendientes.length > 0 && <section aria-label="Conceptos sin precio" className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm space-y-1">
      <p><b>{pendientes.length === 1 ? "Falta el precio de 1 concepto." : `Falta el precio de ${pendientes.length} conceptos.`}</b> Abre cada uno y arma su análisis, a mano o con IA. Mientras tanto suman $0.00 al total.</p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">{pendientes.slice(0, 20).map(c => <Link key={c.apu_id} className="underline" href={`/apus/${c.apu_id}`} title={c.descripcion.slice(0, 200)}>{c.matriz ?? c.clave}</Link>)}{pendientes.length > 20 && <span>y {pendientes.length - 20} más</span>}</p></section>}

    {/* Resumen por partida */}
    {conceptos.length > 0 && <section aria-label="Resumen del presupuesto" className="bg-white border-l-4 border-hard p-4 grid sm:grid-cols-2 gap-4">
      <div><h2 className="font-bold mb-1">Resumen por partida</h2>
        <table className="w-full text-sm"><tbody>{grupos.map((g, i) => <tr key={g.id ?? "sin"}>
          <td className="py-0.5 pr-2">{g.id ? `${i + 1}. ` : ""}{g.nombre}</td><td className="py-0.5 text-right">{mxn(g.subtotal)}</td>
          <td className="py-0.5 pl-2 text-right text-slate-600 w-14">{subtotal ? `${((g.subtotal / subtotal) * 100).toFixed(1)}%` : ""}</td></tr>)}</tbody></table></div>
      <dl className="grid grid-cols-2 gap-y-1 content-start">
        <dt>Subtotal</dt><dd className="text-right">{mxn(subtotal)}</dd>
        <dt>IVA {n4(Number(p.iva_pct))}%</dt><dd className="text-right">{mxn(iva)}</dd>
        <dt className="font-bold text-lg">Total</dt><dd className="text-right font-bold text-xl">{mxn(total)}</dd>
        <dd className="col-span-2 text-xs text-slate-600 text-right">({importeConLetra(total)})</dd></dl>
    </section>}

    {/* Agregar partida y concepto */}
    {edita && <div className="grid gap-3 lg:grid-cols-3">
      <form action={crearPartida} className="bg-white p-3 border border-line space-y-2">
        <input type="hidden" name="project_id" value={id} />
        <label className="text-sm font-medium block">Nueva partida<input name="nombre" className="inp font-normal" placeholder="Ej. Preliminares, Cimentación, Muros" required maxLength={200} /></label>
        <button className="btn2"><IconPlus />Agregar partida</button>
      </form>
      <form action={agregarConcepto} className="bg-white p-3 border border-line grid sm:grid-cols-4 gap-2 items-end lg:col-span-2">
        <input type="hidden" name="project_id" value={id} />
        <label className="text-sm font-medium sm:col-span-4">Agregar concepto
          <select name="apu_id" className="inp font-normal" required defaultValue="">
            <option value="" disabled>Selecciona una matriz de APU</option>
            {apus?.map(a => <option key={a.id} value={a.id}>{a.clave} — {a.descripcion.length > 110 ? `${a.descripcion.slice(0, 110)}…` : a.descripcion} ({a.unidad})</option>)}
          </select></label>
        {partidas.length > 0 && <label className="text-sm sm:col-span-2">Partida<select name="partida_id" className="inp" defaultValue={partidas[partidas.length - 1].id}>
          {partidas.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {x.nombre}</option>)}<option value="">Sin partida</option></select></label>}
        <label className="text-sm">Cantidad<input name="cantidad" type="number" step="0.0001" min="0" className="inp" placeholder="0" required /></label>
        <button className="btn inline-flex items-center justify-center gap-1.5" disabled={!apus?.length}><IconPlus />Agregar</button>
      </form>
    </div>}

    {/* Conceptos agrupados por partida */}
    {!conceptos.length && !partidas.length ? <p>Este presupuesto aún no tiene conceptos. Crea partidas (opcional) y agrega matrices de APU para comenzar.</p> :
    <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full">
      <thead><tr><th className="th">Clave</th><th className="th">Concepto</th><th className="th">Unidad</th>
        <th className="th text-right">Cantidad</th><th className="th text-right">Precio unitario</th><th className="th text-right">Importe</th><th className="th"><span className="sr-only">Acciones</span></th></tr></thead>
      {grupos.map(g => {
        const pos = g.id ? partidas.findIndex(x => x.id === g.id) : -1;
        return <tbody key={g.id ?? "sin"}>
          <tr><td colSpan={7} className="pt-5 pb-1">
            {edita && g.id && editarPid === g.id ?
              <form action={editarPartida} className="flex gap-1 items-center"><input type="hidden" name="id" value={g.id} /><input type="hidden" name="project_id" value={id} />
                <input name="nombre" defaultValue={g.nombre} className="inp max-w-md" required maxLength={200} aria-label="Nombre de la partida" autoFocus />
                <button className="icon-btn" title="Guardar nombre" aria-label="Guardar nombre"><IconCheck /></button>
                <Link href={volver} className="icon-btn" title="Cancelar" aria-label="Cancelar"><IconX /></Link></form> :
              <div className="flex flex-wrap items-center gap-1">
                <h2 className="font-bold uppercase tracking-wide mr-2">{pos >= 0 ? `${pos + 1}. ` : ""}{g.nombre}</h2>
                {edita && g.id && <>
                  <Link href={`${volver}?partida=${g.id}`} className="icon-btn" title="Cambiar nombre" aria-label={`Cambiar nombre de ${g.nombre}`}><IconEdit /></Link>
                  <form action={moverPartida}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="project_id" value={id} /><input type="hidden" name="dir" value="arriba" />
                    <button className="icon-btn" disabled={pos === 0} title="Subir partida" aria-label={`Subir ${g.nombre}`}><IconUp /></button></form>
                  <form action={moverPartida}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="project_id" value={id} /><input type="hidden" name="dir" value="abajo" />
                    <button className="icon-btn" disabled={pos === partidas.length - 1} title="Bajar partida" aria-label={`Bajar ${g.nombre}`}><IconDown /></button></form>
                  <DelBtn tabla="partidas" id={g.id} volver={volver} que={`la partida «${g.nombre}» (sus conceptos pasan a «Sin partida»)`} /></>}
              </div>}
          </td></tr>
          {!g.conceptos.length && <tr><td colSpan={7} className="td text-sm text-slate-600">Sin conceptos. Agrégalos arriba eligiendo esta partida.</td></tr>}
          {g.conceptos.map(c => <tr key={c.id}>
            <td className="td whitespace-nowrap"><Link className="underline" href={`/apus/${c.apu_id}`}>{c.clave}</Link>
              {c.matriz && c.matriz !== c.clave && <div className="text-xs text-slate-600" title="La matriz de donde sale el precio. No aparece en el PDF ni en el Excel">Matriz: {c.matriz}</div>}</td>
            <td className="td">{c.descripcion}</td><td className="td">{c.unidad}</td>
            <td className="td text-right">{edita ?
              <form action={actualizarConcepto} className="flex flex-wrap items-center justify-end gap-1"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="project_id" value={id} />
                {partidas.length > 0 && <select name="partida_id" defaultValue={c.partida_id ?? ""} className="inp w-36 text-sm" aria-label={`Partida de ${c.clave}`} title="Mover a otra partida">
                  {partidas.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {x.nombre}</option>)}<option value="">Sin partida</option></select>}
                <input name="cantidad" type="number" step="0.0001" min="0" defaultValue={c.cantidad} className="inp w-28 text-right" required aria-label={`Cantidad de ${c.clave}`} />
                <button className="icon-btn" title="Guardar cantidad y partida" aria-label={`Guardar ${c.clave}`}><IconCheck /></button></form>
              : n4(c.cantidad)}</td>
            <td className="td text-right">{mxn(c.pu)}</td><td className="td text-right">{mxn(c.importe)}</td>
            <td className="td">{edita && <DelBtn tabla="budget_items" id={c.id} volver={volver} que={`el concepto ${c.clave} del presupuesto`} />}</td>
          </tr>)}
          {g.conceptos.length > 0 && <tr><td colSpan={5} className="py-1.5 text-right text-sm">Subtotal {g.nombre.toLowerCase()}</td>
            <td className="py-1.5 text-right font-medium border-t border-ink">{mxn(g.subtotal)}</td><td /></tr>}
        </tbody>;
      })}
      <tfoot>
        <tr><td colSpan={5} className="pt-4 text-right">Subtotal</td><td className="pt-4 text-right">{mxn(subtotal)}</td><td /></tr>
        <tr><td colSpan={5} className="text-right">IVA {n4(Number(p.iva_pct))}%</td><td className="text-right">{mxn(iva)}</td><td /></tr>
        <tr><td colSpan={5} className="pt-1 text-right font-bold">Total del presupuesto</td><td className="pt-1 text-right font-bold">{mxn(total)}</td><td /></tr>
      </tfoot></table></div>}

    {edita && <div className="pt-2"><DelBtn tabla="projects" id={id} volver="/proyectos" texto="Eliminar presupuesto" que="este presupuesto" /></div>}
  </div>;
}
