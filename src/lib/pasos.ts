// El camino de una obra, del primer concepto al último cobro. Lo usan las pestañas de la obra y la pantalla de entrega.
export type Avance = { conceptos: number; sinPrecio: number; indirectos: boolean; programa: boolean; entregado: boolean; estimaciones: number; estimada: boolean; pagada: boolean; edita: boolean };
// facil: cómo se le dice en la app; texto: el nombre técnico, que sale en chico
export type Paso = { ruta: string; facil: string; texto: string; hecho: boolean; sigue: boolean; bloqueado: boolean; detalle: string };

export function pasosDe(a: Avance): Paso[] {
  const hay = a.conceptos > 0, conPrecio = hay && a.sinPrecio === 0, fin = a.estimada && a.pagada;
  // Los indirectos y el programa son opcionales: se proponen mientras no se haya entregado, pero no detienen a nadie
  const sigue = !hay ? "" : a.entregado ? (fin ? null : "/estimaciones") : !conPrecio ? "/analisis" : a.edita && !a.indirectos ? "/indirectos" : !a.programa ? "/programa" : "/entrega";
  const paso = (ruta: string, facil: string, texto: string, hecho: boolean, listo: string, falta: string): Paso => ({ ruta, facil, texto, hecho, sigue: ruta === sigue, bloqueado: !hay && ruta !== "", detalle: hecho ? listo : falta });
  const n = a.sinPrecio;
  return [
    paso("", "Qué se hace", "Presupuesto", hay, a.conceptos === 1 ? "Ya tiene 1 trabajo." : `Ya tiene ${a.conceptos} trabajos.`, "Empieza aquí: agrega los trabajos que lleva la obra."),
    paso("/analisis", "Cuánto cuesta", "Análisis", conPrecio, "Todos los trabajos tienen precio.", n === 1 ? "Falta ponerle precio a 1 trabajo." : `Falta ponerle precio a ${n} trabajos.`),
    ...(a.edita ? [paso("/indirectos", "Gastos extra", "Indirectos", a.indirectos, "Ya sumaste los gastos de oficina.", a.entregado ? "Esta obra se entregó con los porcentajes de cada matriz." : "Opcional: suma los gastos de oficina. Si no los tienes a la mano, sáltate este paso.")] : []),
    paso("/programa", "Cuándo", "Programa", a.programa, "Ya tiene fechas.", "Opcional: ponle fechas a la obra. Puedes hacerlo después."),
    paso("/entrega", "Entregar", "Entrega", a.entregado, "Ya se lo entregaste al cliente y sus precios quedaron fijos.", "Revisa el total, descarga el PDF y márcalo como entregado."),
    paso("/estimaciones", "Cobrar", "Estimaciones", fin, "Obra terminada: ya se cobró todo.", !a.entregado ? "Podrás cobrar cuando entregues el presupuesto." : a.estimada ? "Ya pediste el cobro de toda la obra. Falta que te paguen." : a.estimaciones ? "Sigue cobrando conforme avanza la obra." : "Haz tu primer cobro cuando ya haya avance."),
  ];
}
