import { ctx } from "@/lib/org";
import { Contenido } from "@/components/Esqueleto";
import { PestanasInsumos } from "@/components/Pestanas";

export default async function PartesInsumos({ children }: { children: React.ReactNode }) {
  const { canWrite } = await ctx();
  return <><PestanasInsumos edita={canWrite} /><Contenido dentro>{children}</Contenido></>;
}
