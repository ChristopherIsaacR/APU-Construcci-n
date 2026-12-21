import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/env";
// Middleware mínimo (sin librerías de Supabase). Es una puerta de UX:
// la autenticación real se valida en el servidor con getUser() (src/lib/org.ts) y con RLS.
export function middleware(req: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_KEY)
    return new NextResponse(
      "Configuración incompleta: faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (o NEXT_PUBLIC_SUPABASE_ANON_KEY) en Vercel. Agrégalas en Settings → Environment Variables y haz Redeploy.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  const p = req.nextUrl.pathname;
  if (p.startsWith("/login") || p.startsWith("/auth")) return NextResponse.next();
  const hayCookie = req.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
  if (!hayCookie) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}
// Deja pasar sin sesión los archivos públicos (logo, íconos, imágenes), para que se vean también en el login
export const config = { matcher: ["/((?!_next|icons|manifest.webmanifest|sw.js|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"] };
