// Solo en desarrollo: al arrancar `npm run dev` abre cada pantalla una vez para dejarla preparada.
// Sin esto, la primera visita a cada una tarda varios segundos. En producción no hace nada: ya van preparadas.
const X = "00000000-0000-4000-8000-000000000000", OBRA = `/proyectos/${X}`; // no existe: solo sirve para preparar la pantalla
const PANTALLAS = ["/login", "/", OBRA, "/apus", "/insumos", "/insumos/cotizador", `/apus/${X}`, "/importar", `${OBRA}/analisis`, `${OBRA}/explosion`, `${OBRA}/programa`, `${OBRA}/estimaciones`,
  `${OBRA}/estimaciones/1`, `${OBRA}/indirectos`, `${OBRA}/entrega`, "/insumos/precios", "/insumos/fsr", "/insumos/maquinaria", `${OBRA}/programa/suministros`, "/buscar", "/proyectos/importar"];
export function register() {
  if (process.env.NODE_ENV !== "development" || process.env.NEXT_RUNTIME !== "nodejs") return;
  setTimeout(async () => {
    const t = Date.now();
    // La cookie es falsa: pasa la primera puerta, y al no haber sesión la pantalla responde sin leer ni guardar datos
    for (const p of PANTALLAS) await fetch(`http://localhost:${process.env.PORT || 3000}${p}`, { headers: { cookie: "sb-local-auth-token=preparar" }, redirect: "manual", signal: AbortSignal.timeout(60_000) }).then(r => r.text()).catch(() => {});
    console.log(`Pantallas preparadas en ${Math.round((Date.now() - t) / 1000)} s`);
  }, 1500);
}
