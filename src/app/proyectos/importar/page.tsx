import Link from "next/link";
import { ctx } from "@/lib/org";
import { todas } from "@/lib/explosion";
import type { MatrizCat } from "@/lib/catalogo";
import { CatalogoLicitacion } from "@/components/CatalogoLicitacion";
import { usoIA } from "../../actions";

export const maxDuration = 60; // la comparación con IA puede tardar

export default async function ImportarCatalogo() {
  const { sb, org, canWrite } = await ctx();
  if (!canWrite || !org) return <p>Tu rol no permite crear presupuestos.</p>;
  const [matrices, uso] = await Promise.all([
    todas<MatrizCat>((a, b) => sb.from("apus").select("id,clave,descripcion,unidad,tipo").eq("org_id", org).order("clave").range(a, b)), usoIA()]);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">Presupuesto desde un catálogo</h1>
      <p className="text-sm text-slate-600 max-w-2xl">Sube el Excel de conceptos que te dio el cliente. La app encuentra las partidas, los conceptos y las cantidades; tú revisas y nada se guarda hasta que lo confirmes.</p></div>
      <Link className="btn2" href="/proyectos">Volver a presupuestos</Link></div>
    <CatalogoLicitacion matrices={matrices} uso={uso} /></div>;
}
