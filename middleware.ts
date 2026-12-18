import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/env";
export async function middleware(req: NextRequest) {
  const publica = req.nextUrl.pathname.startsWith("/login") || req.nextUrl.pathname.startsWith("/auth");
  if (!SUPABASE_URL || !SUPABASE_KEY)
    return new NextResponse("Configuración incompleta: faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (o NEXT_PUBLIC_SUPABASE_ANON_KEY) en Vercel.", { status: 503 });
  let res = NextResponse.next({ request: req });
  try {
    const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: { getAll: () => req.cookies.getAll(), setAll: (l) => { l.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); } },
    });
    const { data: { user } } = await sb.auth.getUser(); // valida el JWT contra Supabase
    if (!user && !publica) return NextResponse.redirect(new URL("/login", req.url));
  } catch {
    if (!publica) return NextResponse.redirect(new URL("/login", req.url)); // falla cerrado, sin 500
  }
  return res;
}
export const config = { matcher: ["/((?!_next|icons|manifest.webmanifest|sw.js|favicon.ico).*)"] };
