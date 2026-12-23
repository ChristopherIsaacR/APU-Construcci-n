-- Calculadora de FSR (factor de salario real). Cada fila es un cálculo aplicado: guarda los datos usados y permite deshacerlo.
-- Los datos del último cálculo son los que propone la pantalla la próxima vez.
create table fsr_calculos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid default auth.uid(),
  datos jsonb not null,                -- año, salario mínimo, UMA, prima de riesgo, días…
  cambios jsonb not null,              -- [{id, precio, antes, despues}]
  n int not null check (n > 0),
  deshecho_at timestamptz
);
create index fsr_calculos_org on fsr_calculos(org_id, created_at desc);
alter table fsr_calculos enable row level security;
create policy fsr_calculos_sel on fsr_calculos for select using (is_member(org_id));
create policy fsr_calculos_ins on fsr_calculos for insert with check (can_write(org_id));
create policy fsr_calculos_upd on fsr_calculos for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on fsr_calculos from anon, authenticated;
grant select, insert, update on fsr_calculos to authenticated;

-- Aplica todos los factores o ninguno. Comprueba el salario y el factor anteriores: si alguien los cambió, el cálculo ya no vale.
create function aplicar_fsr(p_org uuid, p_datos jsonb, p_cambios jsonb) returns int
language plpgsql security invoker set search_path=public as $$
declare v_n int;
begin
  if not can_write(p_org) then raise exception 'sin_permiso'; end if;
  update insumos i set fsr = c.despues
    from jsonb_to_recordset(p_cambios) as c(id uuid, precio numeric, antes numeric, despues numeric)
    where i.id = c.id and i.org_id = p_org and i.tipo = 'mano_obra' and i.precio = c.precio and i.fsr = c.antes;
  get diagnostics v_n = row_count;
  if v_n = 0 or v_n <> jsonb_array_length(p_cambios) then raise exception 'salarios_cambiaron'; end if;
  insert into fsr_calculos (org_id, datos, cambios, n) values (p_org, p_datos, p_cambios, v_n);
  return v_n;
end $$;

-- Regresa los factores anteriores. Solo el último cálculo vigente; respeta los que se editaron a mano después.
create function deshacer_fsr(p_id uuid) returns int
language plpgsql security invoker set search_path=public as $$
declare v fsr_calculos; v_n int;
begin
  select * into v from fsr_calculos where id = p_id and deshecho_at is null for update;
  if not found then raise exception 'ya_deshecho'; end if;
  if not can_write(v.org_id) then raise exception 'sin_permiso'; end if;
  if exists (select 1 from fsr_calculos a where a.org_id = v.org_id and a.deshecho_at is null and a.created_at > v.created_at) then
    raise exception 'no_es_el_ultimo'; end if;
  update insumos i set fsr = c.antes
    from jsonb_to_recordset(v.cambios) as c(id uuid, antes numeric, despues numeric)
    where i.id = c.id and i.org_id = v.org_id and i.fsr = c.despues;
  get diagnostics v_n = row_count;
  update fsr_calculos set deshecho_at = now() where id = p_id;
  return v_n;
end $$;
revoke all on function aplicar_fsr(uuid, jsonb, jsonb) from public, anon;
revoke all on function deshacer_fsr(uuid) from public, anon;
grant execute on function aplicar_fsr(uuid, jsonb, jsonb) to authenticated;
grant execute on function deshacer_fsr(uuid) to authenticated;
