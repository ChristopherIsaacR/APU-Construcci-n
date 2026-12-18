import { z } from "zod";
// Solo para PREVISUALIZAR en cliente. El valor oficial es apu_precio_unitario() en BD.
export const ApuLine = z.object({ cantidad: z.number().nonnegative().max(1e9), precio: z.number().nonnegative().max(1e9) });
export const Indirectos = z.object({ ind: z.number().min(0).max(100), fin: z.number().min(0).max(100), uti: z.number().min(0).max(100), car: z.number().min(0).max(100) });
export function precioUnitario(lines: z.infer<typeof ApuLine>[], p: z.infer<typeof Indirectos>) {
  const cd = lines.reduce((s, l) => s + l.cantidad * l.precio, 0);
  const f = (1 + p.ind / 100) * (1 + p.fin / 100) * (1 + p.uti / 100) * (1 + p.car / 100);
  return { costoDirecto: Math.round(cd * 100) / 100, pu: Math.round(cd * f * 100) / 100 };
}
// FASAR simplificado: Fsr = Ps*(Tp/Tl) + Tp/Tl ; Tp=días pagados, Tl=días laborados, Ps=prestaciones
export const fasar = (tp: number, tl: number, ps: number) => (ps * tp) / tl + tp / tl;
