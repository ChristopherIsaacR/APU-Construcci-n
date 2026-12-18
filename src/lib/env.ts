// La integración Vercel↔Supabase crea NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (nueva) y/o NEXT_PUBLIC_SUPABASE_ANON_KEY (legada).
// Deben referenciarse literalmente para que Next las inyecte.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
