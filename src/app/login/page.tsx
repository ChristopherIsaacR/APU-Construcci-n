"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
export default function Login() {
  const [email, setEmail] = useState(""), [pass, setPass] = useState(""), [msg, setMsg] = useState("");
  const r = useRouter(), sb = supabaseBrowser();
  useEffect(() => { sb.auth.getSession().then(({ data }) => { if (data.session) { r.push("/"); r.refresh(); } }); }, []);
  const done = (e: { message: string } | null, ok: string) => { if (e) setMsg(e.message); else { setMsg(ok); } };
  return (<div className="max-w-sm mx-auto mt-10 space-y-3">
    <h1 className="text-2xl font-bold">Entrar</h1>
    <input className="inp" type="email" placeholder="Correo" value={email} onChange={e => setEmail(e.target.value)} />
    <input className="inp" type="password" placeholder="Contraseña (mínimo 12 caracteres)" value={pass} onChange={e => setPass(e.target.value)} />
    <div className="flex gap-2">
      <button className="btn" onClick={async () => { const { error } = await sb.auth.signInWithPassword({ email, password: pass });
        if (error) setMsg("Correo o contraseña incorrectos"); else { r.push("/"); r.refresh(); } }}>Entrar</button>
      <button className="btn2" onClick={async () => { if (pass.length < 12) return setMsg("La contraseña necesita 12 caracteres o más");
        done((await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: `${location.origin}/auth/callback` } })).error, "Revisa tu correo para confirmar la cuenta"); }}>Crear cuenta</button>
      <button className="btn2" onClick={async () => done((await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback` } })).error, "Te enviamos un enlace de acceso")}>Enlace por correo</button>
    </div><p role="status" className="text-sm">{msg}</p></div>);
}
