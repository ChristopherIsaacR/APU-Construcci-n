-- Calculadora de indirectos por presupuesto. Cada fila guarda los gastos capturados; con n > 0 además cambió el % de n matrices y se puede deshacer.
create table indirectos_calculos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid default auth.uid(),
  datos jsonb not null,                -- gastos de oficina central y de campo, meses, costo directo anual
  pct numeric(6,3) not null check (pct between 0 and 100),
  cambios jsonb not null,              -- [{id, antes}] de cada matriz
  n int not null check (n >= 0),
  deshecho_at timestamptz,
  foreign key (project_id, org_id) references projects(id, org_id) on delete cascade
);
create index indirectos_calculos_org on indirectos_calculos(org_id, created_at desc);
create index indirectos_calculos_project on indirectos_calculos(project_id, created_at desc);
alter table indirectos_calculos enable row level security;
-- Trae sueldos de la oficina: solo lo ve quien puede editar, no los de solo lectura
create policy indirectos_calculos_sel on indirectos_calculos for select using (can_write(org_id));
create policy indirectos_calculos_ins on indirectos_calculos for insert with check (can_write(org_id));
create policy indirectos_calculos_upd on indirectos_calculos for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on indirectos_calculos from anon, authenticated;
grant select, insert, update on indirectos_calculos to authenticated;

-- Matrices del presupuesto con su costo directo. otros: presupuestos sin entregar que también las usan y cambiarían.
create function indirectos_matrices(p_project uuid) returns jsonb
language sql stable security invoker set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('apu_id', a.id, 'clave', a.clave, 'descripcion', a.descripcion, 'pct', a.indirecto_pct,
           'costo', c.costo, 'importe', b.cantidad * c.costo, 'otros', o.nombres) order by b.orden, a.clave), '[]')
  from (select apu_id, sum(cantidad) cantidad, min(nullif(orden, 0)) orden from budget_items where project_id = p_project group by apu_id) b
  join apus a on a.id = b.apu_id
  cross join lateral (select apu_costo_directo(a.id) costo offset 0) c
  cross join lateral (select coalesce(jsonb_agg(distinct p.nombre), '[]') nombres from budget_items x join projects p on p.id = x.project_id
    where x.apu_id = a.id and x.project_id <> p_project
      and not exists (select 1 from entregas e where e.project_id = p.id and e.reabierto_at is null)) o $$;

-- Guarda los gastos y, si hay cambios, pone el % en esas matrices: todas o ninguna. "antes" evita pisar lo que otra persona cambió.
create function aplicar_indirectos(p_project uuid, p_datos jsonb, p_pct numeric, p_cambios jsonb) returns int
language plpgsql security invoker set search_path=public as $$
declare v_org uuid; v_n int := 0;
begin
  select org_id into v_org from projects where id = p_project;
  if v_org is null or not can_write(v_org) then raise exception 'sin_permiso'; end if;
  if exists (select 1 from entregas where project_id = p_project and reabierto_at is null) then raise exception 'presupuesto_entregado'; end if;
  if jsonb_array_length(p_cambios) > 0 then
    update apus a set indirecto_pct = p_pct
      from jsonb_to_recordset(p_cambios) as c(id uuid, antes numeric)
      where a.id = c.id and a.org_id = v_org and a.tipo = 'concepto' and a.indirecto_pct = c.antes
        and exists (select 1 from budget_items b where b.project_id = p_project and b.apu_id = a.id);
    get diagnostics v_n = row_count;
    if v_n <> jsonb_array_length(p_cambios) then raise exception 'matrices_cambiaron'; end if;
  end if;
  insert into indirectos_calculos (org_id, project_id, datos, pct, cambios, n) values (v_org, p_project, p_datos, p_pct, p_cambios, v_n);
  return v_n;
end $$;

-- Regresa los % anteriores. Primero hay que deshacer los cálculos más recientes que tocaron las mismas matrices.
create function deshacer_indirectos(p_id uuid) returns int
language plpgsql security invoker set search_path=public as $$
declare v indirectos_calculos; v_n int;
begin
  select * into v from indirectos_calculos where id = p_id and deshecho_at is null and n > 0 for update;
  if not found then raise exception 'ya_deshecho'; end if;
  if exists (select 1 from entregas where project_id = v.project_id and reabierto_at is null) then raise exception 'presupuesto_entregado'; end if;
  if exists (select 1 from indirectos_calculos a, jsonb_array_elements(a.cambios) x
             where a.org_id = v.org_id and a.deshecho_at is null and a.created_at > v.created_at
               and x->>'id' in (select y->>'id' from jsonb_array_elements(v.cambios) y)) then
    raise exception 'hay_uno_mas_reciente'; end if;
  update apus a set indirecto_pct = c.antes
    from jsonb_to_recordset(v.cambios) as c(id uuid, antes numeric)
    where a.id = c.id and a.org_id = v.org_id and a.indirecto_pct = v.pct;
  get diagnostics v_n = row_count;
  update indirectos_calculos set deshecho_at = now() where id = p_id;
  return v_n;
end $$;
revoke all on function indirectos_matrices(uuid) from public, anon;
revoke all on function aplicar_indirectos(uuid, jsonb, numeric, jsonb) from public, anon;
revoke all on function deshacer_indirectos(uuid) from public, anon;
grant execute on function indirectos_matrices(uuid) to authenticated;
grant execute on function aplicar_indirectos(uuid, jsonb, numeric, jsonb) to authenticated;
grant execute on function deshacer_indirectos(uuid) to authenticated;
