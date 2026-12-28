"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconAlert, IconCheck } from "@/components/icons";

type Modo = "entrar" | "crear" | "enlace";
const TEXTOS: Record<Modo, { titulo: string; ayuda: string; boton: string }> = {
  entrar: { titulo: "Entrar", ayuda: "Usa el correo con el que te registraste.", boton: "Entrar" },
  crear: { titulo: "Crear cuenta", ayuda: "Te mandaremos un correo para confirmarla.", boton: "Crear cuenta" },
  enlace: { titulo: "Entrar sin contraseña", ayuda: "Te mandamos un enlace a tu correo. Ábrelo en este mismo navegador y entras directo.", boton: "Enviar enlace" },
};
// Supabase contesta en inglés
function explica(e: { message: string; code?: string; status?: number }) {
  if (e.code === "invalid_credentials") return "El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.";
  if (e.code === "email_not_confirmed") return "Falta confirmar tu cuenta. Abre el correo que te enviamos al crearla.";
  if (e.code === "user_already_exists" || e.code === "email_exists") return "Ese correo ya tiene cuenta. Entra con tu contraseña o pide un enlace.";
  if (e.code === "weak_password") return "Esa contraseña es fácil de adivinar. Prueba con una más larga o menos común.";
  if (e.code === "signup_disabled" || e.code === "otp_disabled") return "Por ahora no se pueden crear cuentas nuevas. Pide acceso a quien administra la app.";
  if (e.code === "email_address_invalid" || e.code === "validation_failed") return "Revisa el correo: parece que está mal escrito.";
  if (e.status === 429) return "Hubo demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (!e.status || e.status >= 500) return "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.";
  return `No se pudo completar: ${e.message}`;
}

export default function Login() {
  const [modo, setModo] = useState<Modo>("entrar"), [va, setVa] = useState(false), [ver, setVer] = useState(false), [aviso, setAviso] = useState<{ texto: string; bien?: boolean } | null>(null);
  const r = useRouter(), sb = supabaseBrowser(), t = TEXTOS[modo];
  // Si ya hay sesión, entra directo. Se confirma con el servidor: una sesión vencida o cerrada en otro lado sigue guardada
  // en el navegador, y mandarla al inicio la regresa aquí una y otra vez.
  useEffect(() => {
    let vigente = true;
    (async () => {
      if (!(await sb.auth.getSession()).data.session) return;
      const { data, error } = await sb.auth.getUser();
      if (!vigente) return;
      const reciente = Date.now() - Number(sessionStorage.getItem("entrada") ?? 0) < 15_000; // acaba de entrar solo y el servidor lo regresó
      if (data.user && !reciente) { sessionStorage.setItem("entrada", String(Date.now())); r.push("/"); r.refresh(); return; }
      if (!data.user && (!error?.status || error.status === 429 || error.status >= 500)) return setAviso({ texto: "No se pudo revisar tu sesión. Espera un minuto y recarga la página." });
      await sb.auth.signOut({ scope: "local" });
      if (vigente) setAviso({ texto: "Tu sesión se cerró. Vuelve a entrar." });
    })();
    return () => { vigente = false; };
  }, []);

  const cambia = (m: Modo) => { setModo(m); setAviso(null); };
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (va) return;
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), password = String(f.get("password") ?? ""), emailRedirectTo = `${location.origin}/auth/callback`;
    setVa(true); setAviso(null);
    try {
      if (modo === "entrar") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        r.push("/"); r.refresh(); return; // el botón sigue ocupado hasta que abre el inicio
      }
      const { error } = modo === "crear" ? await sb.auth.signUp({ email, password, options: { emailRedirectTo } }) : await sb.auth.signInWithOtp({ email, options: { emailRedirectTo } });
      if (error) throw error;
      setAviso({ bien: true, texto: modo === "crear" ? `Abre el correo que enviamos a ${email} para confirmar tu cuenta. Si ya tenías una, entra con tu contraseña.` : `Enviamos el enlace a ${email}. Si no lo ves en unos minutos, revisa el correo no deseado.` });
    } catch (x) { setAviso({ texto: explica(x as Error) }); }
    setVa(false);
  }

  const enlace = "font-medium text-navy underline underline-offset-2 hover:text-hard focus-visible:outline-2 focus-visible:outline-hard rounded";
  return <div className="entrada fixed inset-0 z-40 overflow-y-auto bg-white md:grid md:grid-cols-[1.1fr_1fr]">
    <aside className="hidden md:flex sticky top-0 h-screen flex-col bg-navy text-white p-10 lg:p-14">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-rocal-naranja.png" alt="Rocal Consultoría y Construcciones" width={205} height={60} className="h-[60px] w-auto self-start" />
      <p className="mt-auto max-w-xl text-4xl lg:text-5xl font-bold leading-[1.1] tracking-tight text-balance">Del precio unitario al control de la obra</p>
      <ul className="mt-10 border-b border-white/20 text-white/85">
        {["Análisis de precios unitarios", "Presupuestos y explosión de insumos", "Programas de obra y estimaciones"].map(x => <li key={x} className="border-t border-white/20 py-3">{x}</li>)}
      </ul>
    </aside>
    <div className="flex min-h-full items-center justify-center p-6">
      <form method="post" onSubmit={enviar} className="w-full max-w-sm space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-rocal-naranja.png" alt="Rocal Consultoría y Construcciones" width={164} height={48} className="md:hidden h-12 w-auto mb-8" />
        <div><h1 className="text-3xl font-bold">{t.titulo}</h1><p className="mt-1 text-slate-600">{t.ayuda}</p></div>
        <label className="block font-medium">Correo
          <input name="email" type="email" required autoComplete="email" className="inp mt-1 h-11 font-normal" /></label>
        {modo !== "enlace" && <div>
          <div className="flex items-baseline justify-between"><label htmlFor="clave" className="font-medium">Contraseña</label>
            <button type="button" className="text-sm text-slate-600 hover:text-navy focus-visible:outline-2 focus-visible:outline-hard rounded" aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? "Ocultar" : "Mostrar"}</button></div>
          <input id="clave" name="password" type={ver ? "text" : "password"} required minLength={modo === "crear" ? 12 : undefined} autoComplete={modo === "crear" ? "new-password" : "current-password"} aria-describedby={modo === "crear" ? "regla" : undefined} className="inp mt-1 h-11" />
          {modo === "crear" && <p id="regla" className="mt-1 text-sm text-slate-600">12 caracteres o más.</p>}</div>}
        <div aria-live="polite">{aviso && <p className={`flex gap-2 rounded-md border p-3 text-sm ${aviso.bien ? "border-green-700/30 bg-green-50 text-green-900" : "border-red-700/30 bg-red-50 text-red-900"}`}>
          <span className="shrink-0 mt-px">{aviso.bien ? <IconCheck /> : <IconAlert />}</span><span className="min-w-0 break-words">{aviso.texto}</span></p>}</div>
        <button className="btn w-full h-11" disabled={va} aria-busy={va || undefined}>{t.boton}</button>
        <div className="space-y-2 border-t border-line pt-4 text-sm text-slate-600">
          {modo === "entrar" ? <>
            <p>¿Olvidaste tu contraseña? <button type="button" className={enlace} onClick={() => cambia("enlace")}>Entra con un enlace</button></p>
            <p>¿Eres nuevo? <button type="button" className={enlace} onClick={() => cambia("crear")}>Crea tu cuenta</button></p></>
            : <p><button type="button" className={enlace} onClick={() => cambia("entrar")}>Volver a entrar con contraseña</button></p>}
        </div>
      </form>
    </div>
  </div>;
}
