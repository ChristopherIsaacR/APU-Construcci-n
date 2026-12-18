import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (code) await (await supabaseServer()).auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL("/", req.url)); // destino fijo: evita open redirect
}
