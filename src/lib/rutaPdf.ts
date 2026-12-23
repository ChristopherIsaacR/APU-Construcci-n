// Las únicas páginas que se pueden convertir a PDF: las versiones para imprimir de la app
const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const RUTA = new RegExp(`^/(?:apus/${ID}|proyectos/${ID}(?:/(?:explosion|programa(?:/suministros)?|estimaciones/[1-9]\\d{0,3}(?:/generadores)?))?)/imprimir$`, "i");
export const rutaPdf = (r: unknown): r is string => typeof r === "string" && RUTA.test(r);
// Título de la página → nombre de archivo que acepta Windows
export const nombrePdf = (t: string) => `${t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120).replace(/[. ]+$/, "") || "documento"}.pdf`;
