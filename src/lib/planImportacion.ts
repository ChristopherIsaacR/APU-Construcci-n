// Decide qué matrices de un archivo se pueden guardar. Una matriz con cualquier problema NO se guarda:
// es preferible dejar la anterior que guardar una incompleta con un precio más bajo.
export type MatrizArchivo = { clave: string; descripcion: string; unidad: string; tipo: string;
  lineas: { clave: string; cantidad: number; fila: number }[]; fallas: string[] };
export type MatrizLista = Omit<MatrizArchivo, "lineas" | "fallas"> & { lineas: { clave: string; cantidad: number; matriz: boolean }[] };

export function planImportacion(mats: MatrizArchivo[], insumos: Set<string>, existentes: Map<string, string>) {
  const malas = new Map<string, string[]>();
  for (const m of mats) {
    const f = [...m.fallas], antes = existentes.get(m.clave);
    if (antes && antes !== m.tipo) f.push(`Matriz ${m.clave}: en el catálogo es "${antes}" y en el archivo "${m.tipo}".`);
    if (f.length) malas.set(m.clave, f);
  }
  const enArchivo = new Map(mats.map(m => [m.clave, m]));
  // Básico o cuadrilla utilizable: ya existe, o viene en el archivo sin problemas
  const sirve = (clave: string) => {
    const t = existentes.get(clave) ?? (malas.has(clave) ? undefined : enArchivo.get(clave)?.tipo);
    return t === "basico" || t === "cuadrilla";
  };
  // Se repite porque rechazar un básico nuevo puede invalidar a quienes lo usan
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const m of mats) {
      if (malas.has(m.clave)) continue;
      const f = m.lineas.filter(l => !insumos.has(l.clave) && (l.clave === m.clave || !sirve(l.clave)))
        .map(l => `Fila ${l.fila}: la clave ${l.clave} no existe o su básico tiene errores (matriz ${m.clave}).`);
      if (f.length) { malas.set(m.clave, f); cambio = true; }
    }
  }
  const listas: MatrizLista[] = mats.filter(m => !malas.has(m.clave)).map(({ fallas: _, lineas, ...m }) =>
    ({ ...m, lineas: lineas.map(l => ({ clave: l.clave, cantidad: l.cantidad, matriz: !insumos.has(l.clave) })) }));
  const errores = [...malas].flatMap(([clave, f]) => [...f, `La matriz ${clave} no se guardó ni se modificó.`]);
  return { listas, errores };
}
