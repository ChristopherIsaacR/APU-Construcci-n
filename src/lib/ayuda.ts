// Ayuda de cada pantalla, en palabras sencillas. Para cambiar un texto o agregar una palabra, basta con editar este archivo.
export const PALABRAS = {
  Obra: "El trabajo completo que te encargó el cliente, por ejemplo «Barda perimetral».",
  Presupuesto: "La lista de lo que se va a hacer, con cuánto cuesta todo.",
  Concepto: "Cada trabajo de la lista: levantar un muro, colar un piso, pintar.",
  Partida: "Un grupo de trabajos parecidos, como «Cimentación» o «Acabados». Sirve para tener orden.",
  Unidad: "En qué se mide: metros (m), metros cuadrados (m2), piezas (pza)…",
  "Precio unitario": "Lo que cobras por hacer 1 sola unidad. Si 1 m2 de muro vale $500, 10 m2 valen $5,000.",
  Matriz: "La receta de un trabajo: qué materiales y qué trabajadores lleva hacer 1 unidad, y cuánto cuestan.",
  Insumo: "Cada ingrediente de la receta: cemento, block, un albañil, una revolvedora.",
  Básico: "Una mezcla que se prepara para usarse en varias recetas, como el mortero.",
  Cuadrilla: "Un equipo de trabajo, por ejemplo 1 oficial y 1 peón.",
  Rendimiento: "Cuánto avanza un equipo en un día. Ejemplo: 10 m2 de muro por jornada.",
  "Costo directo": "Lo que gastas en materiales, trabajadores y equipo. Todavía sin tu ganancia.",
  Indirectos: "Gastos que no se ven en el muro pero sí se pagan: la oficina, el residente, la luz.",
  Utilidad: "Tu ganancia.",
  "Salario real (FSR)": "Lo que de verdad cuesta un trabajador, contando seguro social, vacaciones y aguinaldo.",
  "Explosión de insumos": "La lista de compras: todo el material y la mano de obra que necesita la obra completa.",
  "Programa de obra": "El calendario: cuándo empieza y termina cada trabajo.",
  Estimación: "El cobro de lo que ya avanzaste. Se hacen varias hasta cobrar toda la obra.",
} as const;
export type Palabra = keyof typeof PALABRAS;
type Ayuda = { titulo: string; que: string; pasos: string[]; palabras: Palabra[] };

const PANTALLAS: [RegExp, Ayuda][] = [
  [/^\/proyectos\/importar/, { titulo: "Cargar el Excel del cliente", que: "Aquí conviertes el Excel que te dieron en una obra, sin copiar nada a mano.", pasos: ["Sube el archivo.", "Revisa que los trabajos y las cantidades estén bien.", "Presiona «Crear obra». Antes de eso no se guarda nada."], palabras: ["Concepto", "Partida", "Matriz", "Indirectos", "Utilidad"] }],
  [/^\/proyectos\/[^/]+\/analisis/, { titulo: "Cuánto cuesta cada trabajo", que: "Aquí ves qué trabajos ya tienen precio y cuáles faltan.", pasos: ["Presiona «Poner precio».", "Di qué materiales y trabajadores lleva.", "La app hace las cuentas y te lleva al siguiente."], palabras: ["Precio unitario", "Matriz", "Insumo", "Costo directo"] }],
  [/^\/proyectos\/[^/]+\/indirectos/, { titulo: "Gastos extra", que: "Aquí sumas los gastos que no se ven en la obra pero que alguien tiene que pagar. Es opcional.", pasos: ["Escribe lo que gastas en la oficina y en la obra.", "La app calcula el porcentaje.", "Presiona el botón para ponerlo en todos los trabajos. Se puede deshacer."], palabras: ["Indirectos", "Costo directo", "Utilidad"] }],
  [/^\/proyectos\/[^/]+\/programa/, { titulo: "Cuándo se hace", que: "Es el calendario de la obra. Es opcional.", pasos: ["Pon cuándo empieza y cuándo termina la obra.", "La app propone las fechas de cada trabajo.", "Cambia las que quieras y guarda."], palabras: ["Programa de obra", "Partida"] }],
  [/^\/proyectos\/[^/]+\/entrega/, { titulo: "Entregar al cliente", que: "Aquí revisas todo por última vez y descargas el presupuesto.", pasos: ["Revisa la lista: lo amarillo conviene arreglarlo.", "Descarga el PDF y dáselo al cliente.", "Presiona «Marcar como entregado» para que los precios ya no cambien."], palabras: ["Presupuesto", "Precio unitario"] }],
  [/^\/proyectos\/[^/]+\/estimaciones/, { titulo: "Cobrar", que: "Aquí cobras lo que ya avanzaste de la obra.", pasos: ["Haz una estimación y escribe cuánto llevas de cada trabajo.", "Descarga el PDF y dáselo al cliente.", "Cuando te paguen, márcala como pagada."], palabras: ["Estimación", "Concepto"] }],
  [/^\/proyectos\/[^/]+\/explosion/, { titulo: "Todo lo que necesita la obra", que: "Es como la lista del súper: cuánto cemento, cuánto block y cuántos días de albañil.", pasos: ["Revisa las cantidades.", "Descárgala en PDF o Excel.", "Presiona «Cotizar materiales» para comparar precios."], palabras: ["Explosión de insumos", "Insumo", "Costo directo"] }],
  [/^\/proyectos\//, { titulo: "Qué se va a hacer", que: "Aquí haces la lista de los trabajos de esta obra.", pasos: ["Presiona «Agregar trabajo».", "Escribe qué se va a hacer y cuánto. Ejemplo: muro de block, 40 m2.", "Repite con cada trabajo y pasa a «Cuánto cuesta»."], palabras: ["Presupuesto", "Concepto", "Partida", "Unidad", "Precio unitario"] }],
  [/^\/apus\/[^/]+/, { titulo: "El precio de un trabajo", que: "Es como una receta: dices qué se necesita para hacer 1 sola unidad y la app calcula el precio.", pasos: ["Pide a la IA una propuesta, o agrega tú cada material y trabajador.", "Revisa las cantidades: son para 1 unidad, no para toda la obra.", "Abre «Gastos y ganancia» y escribe tu porcentaje de utilidad."], palabras: ["Matriz", "Insumo", "Básico", "Cuadrilla", "Rendimiento", "Costo directo", "Indirectos", "Utilidad", "Precio unitario"] }],
  [/^\/apus/, { titulo: "Precios armados", que: "Aquí están guardados todos los trabajos que ya tienen su receta. Los puedes usar en cualquier obra.", pasos: ["Busca un trabajo y ábrelo para ver qué lleva.", "Si es nuevo, es más fácil agregarlo desde la obra."], palabras: ["Matriz", "Concepto", "Básico", "Cuadrilla", "Precio unitario"] }],
  [/^\/insumos\/cotizador/, { titulo: "Precios de proveedores", que: "Aquí guardas cuánto te cobra cada proveedor. La app usa el más barato que siga vigente.", pasos: ["Busca el material.", "Escribe el proveedor y su precio.", "Tus trabajos se actualizan solos, menos las obras ya entregadas."], palabras: ["Insumo"] }],
  [/^\/insumos\/fsr/, { titulo: "Lo que cuesta un trabajador", que: "Un trabajador cuesta más que su sueldo. Aquí se calcula cuánto.", pasos: ["Revisa los datos de tu empresa.", "Elige a qué trabajadores aplicarlo.", "Confirma. Se puede deshacer."], palabras: ["Salario real (FSR)", "Insumo"] }],
  [/^\/insumos/, { titulo: "Materiales y sueldos", que: "Es tu lista de precios: lo que cuesta cada material, trabajador y máquina.", pasos: ["Busca lo que necesitas.", "Si no está, presiona «Nuevo insumo».", "Si cambias un precio, cambia en todas las obras que no has entregado."], palabras: ["Insumo", "Unidad", "Salario real (FSR)"] }],
  [/^\/importar/, { titulo: "Subir desde Excel", que: "Si ya tienes tus precios en Excel, aquí los subes todos juntos.", pasos: ["Elige qué vas a subir.", "Sube el archivo y revisa la vista previa.", "Confirma."], palabras: ["Insumo", "Matriz"] }],
];
const INICIO: Ayuda = { titulo: "Así funciona la app", que: "Te ayuda a saber cuánto cobrar por una obra y a cobrarla.", pasos: ["Crea una obra y escribe qué trabajos lleva.", "Ponle precio a cada trabajo.", "Entrega el presupuesto a tu cliente.", "Cobra conforme avanzas."], palabras: ["Obra", "Presupuesto", "Precio unitario", "Estimación"] };
export const ayudaDe = (ruta: string) => PANTALLAS.find(([r]) => r.test(ruta))?.[1] ?? INICIO;
