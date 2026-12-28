// El Excel elegido en «Nueva obra» pasa a la pantalla de revisión por la memoria del navegador: no se sube ni se guarda en ningún lado.
type Pendiente = { archivo: File; nombre: string; cliente: string };
let pendiente: Pendiente | null = null;
export const dejarCatalogo = (p: Pendiente) => { pendiente = p; };
export const tomarCatalogo = () => { const p = pendiente; pendiente = null; return p; };
