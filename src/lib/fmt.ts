export const mxn = (n: number | string | null) => Number(n ?? 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
export const TIPOS: Record<string, string> = { material: "Material", mano_obra: "Mano de obra", maquinaria: "Maquinaria", herramienta: "Herramienta", subcontrato: "Subcontrato" };
