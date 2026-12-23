import Link from "next/link";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { faltaMigracion } from "@/lib/entrega";
import { esJornada } from "@/lib/fsr";
import { mxn } from "@/lib/fmt";
import { calcularMaq, esHora, maqInicial, type DatosMaq, type Persona } from "@/lib/maquinaria";
import { CalculadoraMaquinaria } from "@/components/CalculadoraMaquinaria";
import { IconPlus } from "@/components/icons";

type Ins = { id: string; clave: string; descripcion: string; unidad: string; precio: number };
type Ficha = { insumo_id: string; datos: DatosMaq; costo: number };

export default async function Maquinaria({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { sb, canWrite } = await ctx();
  if (!canWrite) return <p>Tu rol no permite cambiar la maquinaria. Pide permiso de edición a un administrador de tu empresa.</p>;
  const [maquinas, obreros, { data, error }] = await Promise.all([
    todas<Ins>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,precio").eq("tipo", "maquinaria").order("clave").order("id").range(a, b)),
    todas<Ins & { fsr: number }>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,precio,fsr").eq("tipo", "mano_obra").order("clave").order("id").range(a, b)),
    sb.from("costos_horarios").select("insumo_id,datos,costo").limit(1000)]);
  if (error) console.error("[Maquinaria] leer:", error.message);
  const gente: Persona[] = obreros.filter(o => esJornada(o.unidad)).map(o => ({ id: o.id, clave: o.clave, descripcion: o.descripcion, real: Number(o.precio) * Number(o.fsr ?? 1), sinFsr: Number(o.fsr ?? 1) === 1 }));
  const fichas = new Map(((data ?? []) as Ficha[]).map(f => [f.insumo_id, { ...f, costo: Number(f.costo), datos: { ...maqInicial(), ...f.datos } }]));
  const elegida = maquinas.find(x => x.id === m && esHora(x.unidad)), nueva = m === "nueva";
  const usos = elegida ? ((await sb.from("apu_lines").select("apu:apus!apu_lines_apu_id_org_id_fkey(clave)").eq("insumo_id", elegida.id).limit(200)).data ?? []).map((u: any) => u.apu?.clave as string).filter(Boolean) : [];
  const estado = (x: Ins) => {
    if (!esHora(x.unidad)) return { texto: `Su unidad es "${x.unidad}". Para calcularla debe ser "hr".` };
    const f = fichas.get(x.id);
    if (!f) return { texto: "Precio puesto a mano" };
    const hoy = calcularMaq(f.datos, gente);
    if (hoy.falta) return { texto: hoy.falta, ojo: true };
    if (hoy.costo !== f.costo) return { texto: `Cambió el salario del operador: hoy saldría en ${mxn(hoy.costo)}`, ojo: true };
    if (Number(x.precio) !== f.costo) return { texto: `El precio se cambió después. El cálculo da ${mxn(f.costo)}`, ojo: true };
    return { texto: "Calculado y al día" };
  };
  let sig = 1; const claves = new Set([...maquinas, ...obreros].map(x => x.clave.toUpperCase()));
  while (claves.has(`MAQ-${String(sig).padStart(3, "0")}`)) sig++;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Costo horario de maquinaria</h1>
        <p className="text-sm text-slate-600 max-w-2xl">Cuánto cuesta cada hora que trabaja una máquina: lo que se desgasta, lo que consume y quien la opera. Ese es el precio que se usa en las matrices.</p></div>
      <Link href="/insumos" className="btn2">Volver a insumos</Link></div>
    {error ? <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error)
        ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Corre la migración <b>0012_maquinaria.sql</b> en el editor SQL de Supabase y recarga esta página.</p></>
        : <><b className="text-red-800">No se pudieron leer las máquinas.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>
    : <>
      {(elegida || nueva) ? <CalculadoraMaquinaria key={elegida?.id ?? "nueva"} gente={gente} usos={[...new Set(usos)]} claveSugerida={`MAQ-${String(sig).padStart(3, "0")}`}
          maquina={elegida ? { id: elegida.id, clave: elegida.clave, descripcion: elegida.descripcion, precio: Number(elegida.precio) } : null} inicial={(elegida && fichas.get(elegida.id)?.datos) || maqInicial()} />
        : <Link href="/insumos/maquinaria?m=nueva" className="btn inline-flex items-center gap-1.5"><IconPlus />Nueva máquina</Link>}
      <section className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Tus máquinas</h2>{elegida && <Link href="/insumos/maquinaria?m=nueva" className="btn2">Nueva máquina</Link>}</div>
        {!maquinas.length ? <p className="text-sm">Aún no hay maquinaria en el catálogo.</p> :
        <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full text-sm"><thead><tr><th className="th">Clave</th><th className="th">Máquina</th><th className="th text-right">Precio</th><th className="th pl-4">Estado</th><th className="th" /></tr></thead>
          <tbody>{maquinas.map(x => { const s = estado(x); return <tr key={x.id} className={x.id === elegida?.id ? "font-medium" : ""}><td className="td whitespace-nowrap">{x.clave}</td><td className="td">{x.descripcion}</td>
            <td className="td text-right whitespace-nowrap">{mxn(x.precio)} / {x.unidad}</td><td className={`td pl-4 ${"ojo" in s && s.ojo ? "text-amber-900" : "text-slate-600"}`}>{s.texto}</td>
            <td className="td text-right">{esHora(x.unidad) && x.id !== elegida?.id && <Link className="btn2" href={`/insumos/maquinaria?m=${x.id}`}>{fichas.has(x.id) ? "Abrir" : "Calcular"}</Link>}</td></tr>; })}</tbody></table></div>}</section>
    </>}
  </div>;
}
