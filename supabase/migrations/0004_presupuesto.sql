-- Presupuesto completo: datos de la obra, partidas (capítulos) e IVA.

-- Datos que se imprimen en el encabezado del presupuesto
alter table projects
  add column cliente text check (length(cliente) <= 200),
  add column ubicacion text check (length(ubicacion) <= 300),
  add column fecha date not null default current_date,
  add column iva_pct numeric(5,2) not null default 16 check (iva_pct between 0 and 100),
  add column notas text check (length(notas) <= 3000);   -- condiciones, alcances, vigencia

-- Partidas: agrupan los conceptos (Preliminares, Cimentación, Muros, Acabados…)
create table partidas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  nombre text not null check (length(nombre) between 1 and 200),
  orden int not null default 0,
  unique (id, org_id),
  foreign key (project_id, org_id) references projects(id, org_id) on delete cascade
);
create index partidas_project on partidas(project_id, orden);
alter table partidas enable row level security;
create policy partidas_sel on partidas for select using (is_member(org_id));
create policy partidas_ins on partidas for insert with check (can_write(org_id));
create policy partidas_upd on partidas for update using (can_write(org_id)) with check (can_write(org_id));
create policy partidas_del on partidas for delete using (can_write(org_id));
create trigger t_partidas after insert or update or delete on partidas for each row execute function log_change();

-- Cada concepto puede ir en una partida. Si se borra la partida, el concepto queda "sin partida" (no se borra).
alter table budget_items
  add column partida_id uuid,
  add column orden int not null default 0,
  add constraint budget_items_partida_fk foreign key (partida_id, org_id) references partidas(id, org_id) on delete set null (partida_id);
create index budget_items_partida on budget_items(partida_id);
create index budget_items_project on budget_items(project_id);
