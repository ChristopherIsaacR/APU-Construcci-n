import Link from "@/components/Navegacion";
import { ctx } from "@/lib/org";
import { Importador } from "@/components/Importador";
export default async function Importar() {
  const { canWrite } = await ctx();
  if (!canWrite) return <p>Tu rol no permite importar catálogos.</p>;
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Importar catálogos</h1>
    <p className="text-sm text-slate-600">Sube un archivo de Excel (.xlsx) o CSV con la primera fila de encabezados. Antes de guardar verás una vista previa con los problemas encontrados. Importa primero los insumos y después las matrices que los usan.</p>
    <section className="bg-white border border-line rounded-md p-4 space-y-2"><h2 className="text-lg font-bold">Catálogo de conceptos de una licitación</h2>
      <p className="text-sm text-slate-600">El Excel que da el cliente con partidas, conceptos y cantidades. La app arma el presupuesto completo.</p>
      <Link className="btn2" href="/proyectos/importar">Crear obra desde un catálogo</Link></section>
    <Importador clase="insumos" />
    <Importador clase="matrices" /></div>);
}
