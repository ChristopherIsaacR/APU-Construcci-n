import Link from "next/link";
import { ctx } from "@/lib/org";
import { crearOrg } from "./actions";
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { sb, org, orgName, role } = await ctx();
  if (!org) return (<form action={crearOrg} className="max-w-sm space-y-3"><h1 className="text-2xl font-bold">Crea tu empresa</h1>
    <p>Será el espacio donde guardas tus insumos, matrices y presupuestos.</p>
    {error && <p role="alert" className="border-l-4 border-red-700 bg-white p-2 text-red-800">No se pudo crear: {error.slice(0, 200)}</p>}
    <input name="name" className="inp" placeholder="Nombre de la empresa" required minLength={2} /><button className="btn">Crear empresa</button></form>);
  const [i, a] = await Promise.all([sb.from("insumos").select("id", { count: "exact", head: true }), sb.from("apus").select("id", { count: "exact", head: true })]);
  return (<div className="space-y-4"><h1 className="text-2xl font-bold">{orgName}</h1><p>Tu rol: {role}</p>
    <div className="grid sm:grid-cols-2 gap-4">
      <Link href="/insumos" className="border-l-4 border-hard bg-white p-4"><b className="text-3xl">{i.count ?? 0}</b><br />insumos en catálogo</Link>
      <Link href="/apus" className="border-l-4 border-hard bg-white p-4"><b className="text-3xl">{a.count ?? 0}</b><br />matrices de APU</Link></div></div>);
}
