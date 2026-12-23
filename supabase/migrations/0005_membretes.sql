-- Membretes: hojas de empresa que se pueden elegir al descargar un PDF.
-- Los datos (RFC, teléfonos, domicilios) NO van en este archivo: se cargan aparte, porque el repositorio es público.
create table if not exists membretes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  clave text not null check (clave ~ '^[a-z0-9-]{1,20}$'),        -- va en la dirección: ?empresa=rocal
  corto text not null check (length(corto) between 1 and 40),     -- nombre en el botón
  nombre text not null check (length(nombre) between 1 and 200),  -- razón social
  encabezado text not null default '' check (length(encabezado) <= 1000), -- renglones a la derecha del logo
  pie text not null default '' check (length(pie) <= 1000),       -- renglones al pie de cada página
  logo text not null check (logo ~ '^/[a-z0-9-]+\.png$'),         -- archivo de la carpeta public
  color text not null default '#2563eb' check (color ~ '^#[0-9a-fA-F]{6}$'),
  orden int not null default 0,
  unique (org_id, clave)
);
alter table membretes enable row level security;
drop policy if exists membretes_sel on membretes;
drop policy if exists membretes_adm on membretes;
create policy membretes_sel on membretes for select using (is_member(org_id));
create policy membretes_adm on membretes for all using (is_admin(org_id)) with check (is_admin(org_id)); -- solo admin los cambia
