# Auditoría pre-lanzamiento — APU Construcción (Next.js + Supabase + Vercel, PWA)
⚠️ **Riesgos asumidos:** (1) todo el aislamiento depende de RLS; (2) el cliente habla directo con Supabase; (3) el service worker puede cachear datos sensibles; (4) sin logs externos ni alertas; (5) pagos aún indefinidos.

## FASE 1 — Pruebas ofensivas
| # | Prueba | Qué buscaría | Cómo lo probaría | Sev. | Acceso |
|---|---|---|---|---|---|
| 1 | IDOR entre organizaciones | Leer insumos/APU/presupuestos de otra empresa | 2 usuarios en orgs distintas; con el JWT de A hacer `GET /rest/v1/apus?id=eq.<id de B>` y `select *` sin filtro | Crítica | API+BD |
| 2 | Escalada de rol | Pasar de `lector` a `admin` | Con JWT de lector: `PATCH /rest/v1/org_members?user_id=eq.<yo>` `{"role":"admin"}`; intentar `POST org_members` propio | Crítica | API |
| 3 | Referencias cruzadas | Insertar `apu_lines` de org A apuntando a insumo de org B | `POST /rest/v1/apu_lines` con `insumo_id` ajeno | Alta | API |
| 4 | Rol lector escribe | Insert/update/delete con rol lector | Repetir POST/PATCH/DELETE en cada tabla con JWT de lector | Alta | API |
| 5 | Secretos expuestos | `service_role` en bundle/Git/Vercel | `grep -r "service_role\|eyJ" .next/static`; `gitleaks detect`; revisar variables `NEXT_PUBLIC_*` | Crítica | Código |
| 6 | Acceso `anon` | Tablas legibles sin sesión | `curl` a `/rest/v1/<tabla>` solo con anon key; revisar tablas sin RLS en Dashboard (Security Advisor) | Crítica | API |
| 7 | Manipulación de precios | Cambiar importes/PU desde cliente | Enviar `precio` negativo, `cantidad` 1e12, porcentajes >100; confirmar que importes salen de `presupuesto_importes` | Alta | API |
| 8 | Race conditions | Cambio de precio durante exportación; claves duplicadas | `k6` o 50 `POST` paralelos con misma `clave` → debe fallar por `unique(org_id,clave)` | Media | API |
| 9 | Fuerza bruta/credential stuffing | Login y magic link sin límite | `hydra`/script con 100 intentos; revisar rate limit de Auth y CAPTCHA | Alta | URL |
| 10 | XSS almacenado | Scripts en descripción, nombre de proyecto/org | Guardar `<img src=x onerror=alert(1)>` y renderizar en lista, PDF y Excel | Alta | URL |
| 11 | Inyección en exportación | Fórmulas Excel (`=HYPERLINK(...)`, `=cmd\|...`) | Descripción `=1+1` o `@SUM(...)` y abrir el .xlsx | Media | URL |
| 12 | Importación de archivos | CSV/Excel malicioso, archivos enormes | Subir CSV 500 MB, XLSX con macros, zip bomb; validar tipo, tamaño y filas | Alta | URL |
| 13 | SQLi / PostgREST | Filtros manipulados, funciones RPC | `sqlmap` contra endpoints propios (`/api/*`); probar `or=`, `select=` en REST; revisar funciones `security definer` | Alta | API |
| 14 | Caché PWA | Datos de otra sesión tras logout | Iniciar sesión, usar offline, cerrar sesión, inspeccionar Cache Storage e IndexedDB | Alta | URL |
| 15 | Borrado masivo/backups | Admin comprometido borra todo | Probar `DELETE` sin filtro con rol admin/estimador; verificar PITR y restauración | Alta | BD |
| 16 | Falta de logs | Cambios sin rastro | Modificar precio y buscar quién/cuándo en `audit_log` y en logs de Vercel/Supabase | Media | BD |
| 17 | Cabeceras y CORS | Clickjacking, CSP débil | `curl -I`, securityheaders.com, ZAP baseline | Media | URL |
| 18 | Enumeración de usuarios | Saber si un correo existe | Comparar respuestas de login/reset/signup | Baja | URL |
| 19 | Prompt injection | N/A hoy (no hay LLM) | Reabrir si agregas asistente de IA | — | — |
| 20 | Webhooks de pago | N/A hoy | Reabrir al integrar Stripe/MercadoPago (firma, replay, idempotencia) | — | — |

## FASE 2 — Controles defensivos
| Prueba | Control | Implementación en tu stack | Prio. | Esfuerzo |
|---|---|---|---|---|
| 1,3 | RLS por `org_id` + FKs compuestas | Ya en `0001_schema.sql` (`is_member`, `(id,org_id)`) | P0 | Bajo |
| 2 | Solo admin modifica `org_members`; creación vía RPC | Política `mem_all` + `create_organization()` | P0 | Bajo |
| 4 | Escritura solo `admin/estimador` | `can_write()` en políticas | P0 | Bajo |
| 5 | Escaneo de secretos y variables | `gitleaks` en CI; `service_role` jamás con `NEXT_PUBLIC_`; rotar si se filtró | P0 | Bajo |
| 6 | `revoke` a `anon` + RLS en todas las tablas | Ya en migración; revisar Security Advisor | P0 | Bajo |
| 7 | Constraints + cálculo en BD | `check`, `apu_precio_unitario()`, Zod en cliente y server | P0 | Bajo |
| 8 | Unicidad y transacciones | `unique(org_id,clave)`; operaciones multi-fila en RPC | P1 | Medio |
| 9 | Rate limit + CAPTCHA | Auth Rate Limits y Turnstile en Supabase; contraseña mínima 12 | P1 | Bajo |
| 10 | Escape por defecto y CSP | React escapa; no usar `dangerouslySetInnerHTML`; CSP en `next.config.mjs` | P0 | Bajo |
| 11 | Neutralizar fórmulas | Prefijar `'` a celdas que empiecen con `= + - @` al exportar | P1 | Bajo |
| 12 | Validar importaciones | Límite 5 MB/5,000 filas, solo `.csv/.xlsx`, parseo con Zod por fila | P1 | Medio |
| 13 | Sin SQL dinámico | Solo cliente Supabase/RPC con parámetros; `search_path` fijo en funciones | P1 | Bajo |
| 14 | Caché PWA segura | Serwist: `NetworkOnly` para `*.supabase.co` y `/api`; cifrar/limpiar IndexedDB y Cache en logout | P0 | Medio |
| 15 | Backups y borrado lógico | Plan Pro con PITR; `deleted_at` en vez de DELETE; probar restauración | P1 | Medio |
| 16 | Logs y alertas | `audit_log` (ya), Log Drains de Vercel, Sentry, alertas de errores 401/403 | P1 | Medio |
| 17 | Cabeceras | Ya en `next.config.mjs`; subir a A en securityheaders.com | P1 | Bajo |
| 18 | Respuestas genéricas | Mismo mensaje en login/reset | P2 | Bajo |
| 2 (extra) | MFA para admins | Supabase MFA (TOTP) | P2 | Medio |

## FASE 3 — Plan de acción
### 1. Checklist (P0 → P2)
- [ ] P0 RLS activo en todas las tablas y probado con 2 orgs (pruebas 1–4, 6)
- [ ] P0 Sin `service_role` ni secretos en bundle/Git (`gitleaks`)
- [ ] P0 Importes calculados en BD, constraints probados (prueba 7)
- [ ] P0 Service worker no cachea Supabase; limpieza en logout (prueba 14)
- [ ] P0 CSP y escape de contenido (prueba 10)
- [ ] P1 Rate limit + CAPTCHA en login
- [ ] P1 PITR y restauración probada
- [ ] P1 Logs, Sentry y alertas
- [ ] P1 Neutralizar fórmulas en Excel y validar importaciones
- [ ] P2 MFA admin, mensajes genéricos, revisión de dependencias (`npm audit`, Dependabot)

### 2. Sprints
- **Sprint 1 (bloqueante):** aplicar migración, suite de pruebas RLS, escaneo de secretos, middleware, cabeceras.
- **Sprint 2:** PWA segura, exportaciones seguras, importación validada, rate limit/CAPTCHA.
- **Sprint 3:** backups probados, Sentry y alertas, MFA, pentest externo ligero y ZAP.

### 3. NO lanzar sin esto
1. RLS verificado entre dos organizaciones (lectura **y** escritura).
2. Ningún secreto en cliente ni en Git.
3. Rol y membresía no modificables por el propio usuario.
4. Importes y precios validados y calculados en BD.
5. Backup con restauración probada y caché offline que no sobrevive al logout.

### 4. Herramientas
- **Automatizadas:** gitleaks, ZAP baseline, Burp (pruebas 1–4 y 6 con Repeater), sqlmap (13), k6 (8, 9), `npm audit`, securityheaders.
- **Manuales:** IDOR/roles con dos JWT, caché PWA, XSS en PDF/Excel, restauración de backup.

### 5. Qué NO cubre
Pentest de infraestructura de Vercel/Supabase, ingeniería social, compliance (LFPDPPP, SOC2), pagos y LLM (aún no existen), seguridad de dispositivos de los usuarios.
