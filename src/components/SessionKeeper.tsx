"use client";
import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
// Mantiene fresca la sesión: el cliente del navegador renueva el token y actualiza la cookie.
export function SessionKeeper() {
  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getSession();
    const { data } = sb.auth.onAuthStateChange(() => {});
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
