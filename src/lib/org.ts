import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase-server";
// La sesión se confirma una sola vez por pantalla, aunque la pidan el encabezado y el contenido
export const sesion = cache(async () => { const sb = await supabaseServer(); return { sb, ...await sb.auth.getUser() }; });
// cache: el aviso, las pestañas de la obra y la pantalla la piden a la vez; así se consulta una sola vez
export const ctx = cache(async () => {
  const { sb, data: { user }, error } = await sesion();
  // Una falla de conexión no es lo mismo que no tener sesión: se muestra el error en vez de mandar a iniciar sesión
  if (error && (!error.status || error.status === 429 || error.status >= 500)) throw new Error(`network: ${error.message}`);
  if (!user) redirect("/login");
  const { data: m } = await sb.from("org_members").select("org_id,role,organizations(name)").eq("user_id", user.id).order("org_id").limit(1).maybeSingle();
  return { sb, user, org: m?.org_id as string | undefined, role: m?.role as string | undefined,
    orgName: (m as any)?.organizations?.name as string | undefined, canWrite: m?.role === "admin" || m?.role === "estimador" };
});
