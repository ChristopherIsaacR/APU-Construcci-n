import { ctx } from "@/lib/org";
import { Importador } from "@/components/Importador";
export default async function Importar() {
  const { canWrite } = await ctx();
  if (!canWrite) return <p>Tu rol no permite importar catálogos.</p>;
  return (<div className="space-y-5"><h1 className="text-2xl font-bold">Importar catálogos</h1>
    <p className="text-sm text-slate-600">Sube un archivo de Excel (.xlsx) o CSV con la primera fila de encabezados. Antes de guardar verás una vista previa con los problemas encontrados. Importa primero los insumos y después las matrices que los usan.</p>
    <Importador clase="insumos" />
    <Importador clase="matrices" /></div>);
}
