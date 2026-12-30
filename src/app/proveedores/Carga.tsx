"use client";
import { useState } from "react";
import { campo, leerArchivo, numero } from "@/lib/importar";
import { fechaISO } from "@/lib/proveedores";
import { importarProveedor } from "./actions";

export default function Carga() {
  const [msg, setMsg] = useState(""), [ocupado, setOcupado] = useState(false);
  async function enviar(f: FormData) {
    setOcupado(true);
    try {
      const filas = (await leerArchivo(f.get("archivo") as File)).map(r => ({
        codigo: campo(r, "codigo", "clave", "sku"), descripcion: campo(r, "descripcion", "producto", "concepto"), unidad: campo(r, "unidad", "um"),
        precio: Number(numero(campo(r, "precio", "precio unitario", "pu"))), cotizado_el: fechaISO(campo(r, "fecha")), referencia: campo(r, "referencia", "folio", "cotizacion") }));
      setMsg(await importarProveedor(String(f.get("proveedor")), filas));
    } catch (e) { setMsg(e instanceof Error ? e.message : "No se pudo leer el archivo."); }
    setOcupado(false);
  }
  return <form action={enviar} className="flex flex-wrap gap-2 items-center">
    <input name="proveedor" required placeholder="Proveedor" aria-label="Proveedor" className="border rounded px-2 py-1 bg-transparent" />
    <input name="archivo" type="file" accept=".xlsx,.csv" required aria-label="Lista de precios" />
    <button disabled={ocupado} className="border rounded px-3 py-1">{ocupado ? "Cargando…" : "Cargar lista"}</button>
    <p role="status" className="w-full">{msg}</p></form>;
}
