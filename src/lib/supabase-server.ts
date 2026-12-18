import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_URL, SUPABASE_KEY } from "./env";
// Solo clave pública. NUNCA usar la service_role/secret key en código que llegue al navegador.
export async function supabaseServer() {
  const c = await cookies();
  return createServerClient(SUPABASE_URL!, SUPABASE_KEY!, {
    cookies: { getAll: () => c.getAll(), setAll: (l: { name: string; value: string; options?: any }[]) => { try { l.forEach(({ name, value, options }) => c.set(name, value, options)); } catch { /* Server Component: lo refresca el middleware */ } } },
  });
}
