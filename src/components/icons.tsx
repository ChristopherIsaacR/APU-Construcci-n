// Íconos de línea (estilo Lucide), sin dependencias. Heredan el color del texto.
const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
type P = React.SVGProps<SVGSVGElement>;
export const IconEdit = (p: P) => <svg {...base} {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
export const IconTrash = (p: P) => <svg {...base} {...p}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></svg>;
export const IconCheck = (p: P) => <svg {...base} {...p}><path d="M20 6 9 17l-5-5" /></svg>;
export const IconX = (p: P) => <svg {...base} {...p}><path d="M18 6 6 18M6 6l12 12" /></svg>;
export const IconCopy = (p: P) => <svg {...base} {...p}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>;
export const IconPlus = (p: P) => <svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>;
export const IconAlert = (p: P) => <svg {...base} {...p}><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>;
export const IconUp = (p: P) => <svg {...base} {...p}><path d="m18 15-6-6-6 6" /></svg>;
export const IconDown = (p: P) => <svg {...base} {...p}><path d="m6 9 6 6 6-6" /></svg>;
export const IconSave = (p: P) => <svg {...base} {...p}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" /></svg>;
export const IconPrint = (p: P) => <svg {...base} {...p}><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></svg>;
export const IconExit = (p: P) => <svg {...base} {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>;
export const IconHelp = (p: P) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4" /><path d="M12 17.4v.1" /></svg>;
export const IconBack = (p: P) => <svg {...base} className="ico-atras" {...p}><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>;
export const IconNext = (p: P) => <svg {...base} className="ico-adelante" {...p}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
