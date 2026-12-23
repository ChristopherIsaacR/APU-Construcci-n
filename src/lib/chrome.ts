// Abre un Chrome sin ventana para crear los PDF. En Vercel usa el que trae @sparticuz/chromium; en la computadora, el Google Chrome instalado.
// Las versiones de puppeteer-core y @sparticuz/chromium van en pareja (ver README de Sparticuz/chromium): si se sube una, se sube la otra.
import "server-only";
import puppeteer, { type Browser } from "puppeteer-core";

let programa: Promise<string> | null = null; // se descomprime una sola vez, aunque lleguen dos PDF juntos
export async function abrirChrome(): Promise<Browser> {
  if (!process.env.VERCEL) return puppeteer.launch({ channel: "chrome", headless: true });
  const { default: chromium } = await import("@sparticuz/chromium");
  chromium.setGraphicsMode = false;
  programa ??= chromium.executablePath().catch(e => { programa = null; throw e; });
  const inseguras = ["--disable-web-security", "--allow-running-insecure-content"]; // no hacen falta para nuestras páginas
  return puppeteer.launch({ args: await puppeteer.defaultArgs({ args: chromium.args.filter(a => !inseguras.includes(a)), headless: "shell" }), executablePath: await programa, headless: "shell" });
}
