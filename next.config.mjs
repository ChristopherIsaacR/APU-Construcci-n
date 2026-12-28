// En desarrollo Next necesita 'unsafe-eval' para recargar en vivo; en producción no se permite.
const dev = process.env.NODE_ENV !== "production";
const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`;
// 4 MB: un catálogo de 1000 conceptos con descripciones largas pasa del límite normal (1 MB)
export default {
  // El Chrome que crea los PDF en Vercel va comprimido en esta carpeta y Next no la detecta solo
  outputFileTracingIncludes: { "/pdf": ["./node_modules/@sparticuz/chromium/bin/**/*"] },
  // En desarrollo: no descartar las pantallas ya preparadas, para no esperar otra vez al volver a ellas
  onDemandEntries: { maxInactiveAge: 8 * 3600_000, pagesBufferLength: 40 },
  // Volver a una pantalla vista hace menos de 30 s es inmediato. Guardar cualquier cambio obliga a pedir los datos otra vez.
  experimental: { staleTimes: { dynamic: 30 }, serverActions: { bodySizeLimit: "4mb" } }, async headers() { return [{ source: "/(.*)", headers: [
  { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] }]; } };
