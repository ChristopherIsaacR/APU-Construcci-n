// Crea el PDF de una versión para imprimir y lo entrega para guardar. Es la misma hoja que sale al imprimir.
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { Browser } from "puppeteer-core";
import { ctx } from "@/lib/org";
import { abrirChrome } from "@/lib/chrome";
import { nombrePdf, rutaPdf } from "@/lib/rutaPdf";

export const maxDuration = 60;
const falla = (status: number, error: string, ayuda: string) => NextResponse.json({ error, ayuda }, { status });

export async function POST(req: NextRequest) {
  await ctx(); // si la sesión venció, manda a iniciar sesión
  const d = await req.json().catch(() => null) as { ruta?: unknown; empresa?: unknown } | null;
  if (!d || !rutaPdf(d.ruta) || (d.empresa !== undefined && (typeof d.empresa !== "string" || d.empresa.length > 60)))
    return falla(400, "Ese documento no se puede guardar en PDF.", "Recarga la página y vuelve a intentar.");
  const origen = req.nextUrl.origin, url = new URL(d.ruta, origen);
  if (d.empresa) url.searchParams.set("empresa", d.empresa);
  let chrome: Browser | undefined;
  try {
    chrome = await abrirChrome();
    // Entra con la sesión de quien lo pide, así solo ve lo que esa persona puede ver
    await chrome.setCookie(...(await cookies()).getAll().filter(c => /^(sb-|_vercel_jwt$)/.test(c.name)).map(c => ({ name: c.name, value: encodeURIComponent(c.value), domain: url.hostname, path: "/", secure: url.protocol === "https:", httpOnly: true })));
    const pag = await chrome.newPage();
    // La versión de dev en Vercel pide cuenta de Vercel: con esto el proyecto puede entrar a su propia página (Trusted Sources; o el secreto de Protection Bypass, si se activa)
    const oidc = req.headers.get("x-vercel-oidc-token"), pase = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    if (process.env.VERCEL) await pag.setExtraHTTPHeaders({ ...(oidc && { "x-vercel-trusted-oidc-idp-token": oidc }), ...(pase && { "x-vercel-protection-bypass": pase }) });
    await pag.setJavaScriptEnabled(false); // la hoja ya viene completa del servidor; así no abre la ventana de imprimir ni renueva la sesión por su cuenta
    const r = await pag.goto(url.href, { waitUntil: "load", timeout: 40_000 });
    if (new URL(pag.url()).origin !== origen) throw new Error("la hoja mandó a otro sitio; revisa la protección de acceso (Deployment Protection) en Vercel");
    if (new URL(pag.url()).pathname !== url.pathname) return falla(401, "Tu sesión venció.", "Recarga la página para iniciar sesión de nuevo.");
    if (r?.status() === 404) return falla(404, "No se encontró el documento.", "Puede que lo hayan eliminado. Recarga la página para verlo al día.");
    if (!r?.ok()) throw new Error(`la hoja respondió ${r?.status()}`);
    const pdf = await pag.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 40_000 });
    // En partes (stream): Vercel no deja pasar respuestas completas de más de 4.5 MB
    return new Response(new Blob([pdf as Uint8Array<ArrayBuffer>]).stream(), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nombrePdf(await pag.title()))}` } });
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    console.error("[PDF] crear:", m);
    if (!process.env.VERCEL && /could not find.*chrome/i.test(m)) return falla(500, "No se encontró Google Chrome en esta computadora.", "Instálalo para guardar directo, o usa Imprimir y elige «Guardar como PDF».");
    return falla(500, "No se pudo crear el PDF.", "Vuelve a intentarlo. Si sigue igual, usa Imprimir y elige «Guardar como PDF».");
  } finally { await chrome?.close().catch(() => {}); }
}
