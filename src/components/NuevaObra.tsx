"use client";
import { useState } from "react";
import { crearProyecto } from "@/app/actions";
import { dejarCatalogo } from "@/lib/catalogoPendiente";
import { Ventana } from "./Ventana";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
// Con catálogo, primero se revisa lo que trae y ahí se crea la obra; sin catálogo, se crea vacía.
export function NuevaObra() {
  const [conCatalogo, setConCatalogo] = useState(false);
  async function crear(f: FormData) {
    const archivo = f.get("catalogo"); f.delete("catalogo");
    if (!(archivo instanceof File) || !archivo.name) return crearProyecto(f);
    dejarCatalogo({ archivo, nombre: texto(f, "nombre"), cliente: texto(f, "cliente") });
    return { ir: "/proyectos/importar" };
  }
  return <Ventana titulo="Nueva obra" guardar={conCatalogo ? "Revisar catálogo" : "Crear obra"} accion={crear}>
    <label className="block text-sm font-medium">Nombre<input name="nombre" className="inp mt-1 font-normal" required maxLength={200} autoFocus placeholder="Ej. Barda perimetral" /></label>
    <label className="block text-sm font-medium">Cliente <span className="font-normal text-slate-600">(opcional)</span><input name="cliente" className="inp mt-1 font-normal" maxLength={200} /></label>
    <div className="space-y-1"><label className="block text-sm font-medium">Catálogo de conceptos <span className="font-normal text-slate-600">(opcional)</span>
      <input name="catalogo" type="file" accept=".xlsx,.xls,.csv" className="archivo mt-1" onChange={e => {
        const a = e.target.files?.[0], n = e.target.form?.elements.namedItem("nombre"); setConCatalogo(!!a);
        if (a && n instanceof HTMLInputElement && !n.value.trim()) n.value = a.name.replace(/\.[^.]+$/, "").replace(/_/g, " ").slice(0, 200);
      }} /></label>
      <p className="text-sm text-slate-600">{conCatalogo ? "Sigue revisar sus conceptos y cantidades. La obra se crea hasta que lo confirmes." : "Sube el Excel que te dio el cliente y la obra queda con sus partidas, conceptos y cantidades. Sin él, la obra se crea vacía."}</p></div></Ventana>;
}
