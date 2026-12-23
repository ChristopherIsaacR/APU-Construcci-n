-- Programa de obra: fechas de cada concepto del presupuesto. Va aparte de budget_items para poder ajustarlo aunque el presupuesto ya esté entregado: no cambia ningún precio.
create table programas (
  project_id uuid primary key,
  org_id uuid not null,
  version int not null default 1,      -- sube en cada guardado; evita pisar lo que guardó otra persona
  updated_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  datos jsonb not null,                -- { inicio, fin, semana, periodo, fechas: { id del concepto: [inicio, fin] } }
  foreign key (project_id, org_id) references projects(id, org_id) on delete cascade
);
create index programas_org on programas(org_id);
alter table programas enable row level security;
create policy programas_sel on programas for select using (is_member(org_id));
create policy programas_ins on programas for insert with check (can_write(org_id));
create policy programas_upd on programas for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on programas from anon, authenticated;
grant select, insert, update on programas to authenticated;

-- p_version: la que se abrió en pantalla (0 si aún no había programa). Devuelve la nueva.
create function guardar_programa(p_project uuid, p_datos jsonb, p_version int) returns int
language plpgsql security invoker set search_path=public as $$
declare v_org uuid; v int;
begin
  select org_id into v_org from projects where id = p_project;
  if v_org is null or not can_write(v_org) then raise exception 'sin_permiso'; end if;
  if p_version = 0 then
    insert into programas (project_id, org_id, datos) values (p_project, v_org, p_datos) on conflict (project_id) do nothing returning version into v;
  else
    update programas set datos = p_datos, version = version + 1, updated_at = now(), user_id = auth.uid() where project_id = p_project and version = p_version returning version into v;
  end if;
  if v is null then raise exception 'programa_cambio'; end if;
  return v;
end $$;
revoke all on function guardar_programa(uuid, jsonb, int) from public, anon;
grant execute on function guardar_programa(uuid, jsonb, int) to authenticated;
