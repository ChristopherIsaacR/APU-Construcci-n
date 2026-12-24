import Link from "next/link";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import { faltaMigracion } from "@/lib/entrega";
import { anioSugerido, datosIniciales, valoresDe, type DatosFsr, type Trabajador } from "@/lib/fsr";
import { CalculadoraFsr, DeshacerFsr } from "@/components/CalculadoraFsr";

type Calculo = { id: string; created_at: string; datos: DatosFsr; n: number; deshecho_at: string | null };
const cuando = (f: string) => new Date(f).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });

export default async function Fsr() {
  const { sb, canWrite } = await ctx();
  if (!canWrite) return <p>Tu rol no permite cambiar el FSR. Pide permiso de edición a un administrador de tu empresa.</p>;
  const [filas, { data, error }] = await Promise.all([
    todas<Trabajador>((a, b) => sb.from("insumos").select("id,clave,descripcion,unidad,precio,fsr").eq("tipo", "mano_obra").order("clave").order("id").range(a, b)),
    sb.from("fsr_calculos").select("id,created_at,datos,n,deshecho_at").order("created_at", { ascending: false }).limit(10)]);
  if (error) console.error("[FSR] historial:", error.message);
  const trabajadores = filas.map(t => ({ ...t, precio: Number(t.precio), fsr: Number(t.fsr ?? 1) }));
  const historial = (data ?? []) as Calculo[], ultimo = historial.find(h => !h.deshecho_at);
  // Propone los datos del último cálculo; si es de otro año, con el salario mínimo y la UMA del actual
  const anio = anioSugerido(new Date()), previo = ultimo?.datos;
  const datos = !previo ? datosIniciales(anio) : previo.anio >= anio ? previo : { ...previo, anio, ...valoresDe(anio, previo.zona) };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Factor de salario real (FSR)</h1>
        <p className="text-sm text-slate-600 max-w-2xl">Un trabajador cuesta más que su salario: también pagas IMSS, Infonavit, aguinaldo, vacaciones y los días que descansa. El FSR es el número por el que se multiplica el salario para llegar a ese costo.</p></div>
      <Link href="/insumos" className="btn2">Volver a insumos</Link></div>
    {error && <div role="alert" className="border-l-4 border-red-700 bg-white p-3 text-sm">{faltaMigracion(error)
      ? <><b className="text-red-800">Falta un paso en la base de datos.</b><p>Puedes ver el cálculo, pero no aplicarlo. Corre la migración <b>0010_fsr.sql</b> en el editor SQL de Supabase y recarga esta página.</p></>
      : <><b className="text-red-800">No se pudo leer el historial.</b><p>Recarga la página. Si sigue igual, avisa al desarrollador.</p></>}</div>}
    {!trabajadores.length ? <p>Aún no hay mano de obra en el catálogo. Agrégala en Insumos con el salario diario de cada trabajador.</p>
      : <CalculadoraFsr trabajadores={trabajadores} inicial={datos} bloqueado={!!error} />}
    {historial.length > 0 && <section className="space-y-2"><h2 className="text-lg font-bold">Últimos cálculos aplicados</h2>
      <div className="overflow-x-auto bg-white border border-line p-3"><table className="w-full"><thead><tr><th className="th">Fecha</th><th className="th">Datos</th><th className="th text-right">Trabajadores</th><th className="th" /></tr></thead>
        <tbody>{historial.map(h => <tr key={h.id} className={h.deshecho_at ? "text-slate-500" : ""}>
          <td className="td whitespace-nowrap">{cuando(h.created_at)}</td><td className="td">Año {h.datos.anio}, prima de riesgo {h.datos.prima_riesgo} %</td><td className="td text-right">{h.n}</td>
          <td className="td text-right">{h.deshecho_at ? "Deshecho" : h.id === ultimo?.id && <DeshacerFsr id={h.id} />}</td></tr>)}</tbody></table></div></section>}
  </div>;
}
