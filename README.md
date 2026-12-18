# APU Construcción
## Si conectaste Supabase desde Vercel (integración)
Las variables ya se crean solas. Solo verifica en Vercel → Settings → Environment Variables que existan
`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (o `..._ANON_KEY`) en Production y Preview, y haz Redeploy.
## Base de datos (obligatorio, la integración NO crea tablas)
Supabase → SQL Editor → pega y ejecuta `supabase/migrations/0001_schema.sql`.
En Authentication → URL Configuration agrega tu dominio de Vercel y `https://TU-DOMINIO/auth/callback`.
## Local
`npm i`, copia `.env.example` a `.env.local`, `npm run dev`.
