"use client";
import { useActionState, useState } from "react";
import { preguntar, type Respuesta } from "./actions";

const pesos = (n: number | null | undefined) => (n == null ? "Faltan precios" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN" }));
export default function Agente() {
  const [r, enviar, ocupado] = useActionState<Respuesta, FormData>(preguntar, { texto: "", filas: [], anterior: "" });
  const [q, setQ] = useState("");
  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">Consultas</h1>
    <form action={enviar} className="flex gap-2">
      <input name="pregunta" value={q} onChange={e => setQ(e.target.value)} maxLength={500} required aria-label="Pregunta" placeholder="¿Cuánto costó el m² de muro de tabique en el proyecto X?" className="border rounded px-2 py-1 bg-transparent flex-1" />
      <button disabled={ocupado} className="border rounded px-3 py-1">{ocupado ? "Buscando…" : "Preguntar"}</button></form>
    <p role="status">{r.texto}</p>
    {r.filas.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr><th>Concepto</th><th>Unidad</th><th>Costo directo</th><th>P.U. sin IVA</th><th>Fuente</th></tr></thead>
      <tbody>{r.filas.map((f, i) => <tr key={i} className="border-t align-top"><td>{f.clave} · {f.descripcion}</td><td>{f.unidad}</td>
        <td>{f.costo === undefined ? "—" : pesos(f.costo)}</td><td>{pesos(f.pu)}</td><td>{f.fuente}</td></tr>)}</tbody></table></div>}
  </div>;
}
