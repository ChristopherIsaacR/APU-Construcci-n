import { ctx } from "@/lib/org";
import { cargarPasos } from "@/lib/cargarPasos";
import { Contenido } from "@/components/Esqueleto";
import { PasosObra, SiguientePaso } from "@/components/Pestanas";

export default async function Obra({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params, { sb, canWrite } = await ctx(), x = await cargarPasos(sb, id, canWrite);
  return <>{x && <PasosObra id={id} nombre={x.p.proyecto.nombre} pasos={x.pasos} />}<Contenido dentro>{children}{x && <SiguientePaso id={id} pasos={x.pasos} />}</Contenido></>;
}
