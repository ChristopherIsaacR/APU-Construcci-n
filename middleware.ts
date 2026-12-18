import { NextResponse, type NextRequest } from "next/server";
// Middleware mínimo y SIN librerías (no puede fallar en Edge). Solo es una puerta de UX:
// la autenticación real se valida en el servidor con supabase.auth.getUser() (ver src/lib/org.ts) y con RLS.
export function middleware(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (p.startsWith("/login") || p.startsWith("/auth")) return NextResponse.next();
  const hayCookie = req.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
  if (!hayCookie) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next|icons|manifest.webmanifest|sw.js|favicon.ico).*)"] };
