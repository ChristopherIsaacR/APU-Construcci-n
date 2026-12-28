import { Buscador } from "@/components/Navegacion";
export function BuscarAnalisis({ q = "" }: { q?: string }) {
  return <Buscador ruta="/buscar" className="flex flex-wrap items-end gap-2"><label className="text-sm grow max-w-xl">Buscar un análisis en todas las obras<input name="q" type="search" defaultValue={q} className="inp mt-1" placeholder="Ej. muro de block 15" required minLength={2} maxLength={200} /></label><button className="btn2">Buscar</button></Buscador>;
}
