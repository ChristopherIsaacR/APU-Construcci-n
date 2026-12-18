import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase-server";
export async function ctx() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const { data: m } = await sb.from("org_members").select("org_id,role,organizations(name)").eq("user_id", user.id).limit(1).maybeSingle();
  return { sb, user, org: m?.org_id as string | undefined, role: m?.role as string | undefined,
    orgName: (m as any)?.organizations?.name as string | undefined, canWrite: m?.role === "admin" || m?.role === "estimador" };
}
