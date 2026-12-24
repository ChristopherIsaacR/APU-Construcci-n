-- Actualización de precios de golpe (por % o con la lista de un proveedor), con historial para poder deshacerla.
create table ajustes_precios (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid default auth.uid(),
  motivo text not null check (length(motivo) between 1 and 200),   -- "Materiales +5 %", "Lista: proveedor.xlsx"
  cambios jsonb not null,                                          -- [{id, antes, despues}]
  n int not null check (n > 0),
  deshecho_at timestamptz
);
create index ajustes_precios_org on ajustes_precios(org_id, created_at desc);
alter table ajustes_precios enable row level security;
create policy ajustes_precios_sel on ajustes_precios for select using (is_member(org_id));
create policy ajustes_precios_ins on ajustes_precios for insert with check (can_write(org_id));
create policy ajustes_precios_upd on ajustes_precios for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on ajustes_precios from anon, authenticated;
grant select, insert, update on ajustes_precios to authenticated;

-- Aplica todos los precios o ninguno. "antes" evita pisar un precio que otra persona cambió mientras se revisaba la lista.
create function aplicar_precios(p_org uuid, p_motivo text, p_cambios jsonb) returns int
language plpgsql security invoker set search_path=public as $$
declare v_n int;
begin
  if not can_write(p_org) then raise exception 'sin_permiso'; end if;
  update insumos i set precio = c.despues
    from jsonb_to_recordset(p_cambios) as c(id uuid, antes numeric, despues numeric)
    where i.id = c.id and i.org_id = p_org and i.precio = c.antes;
  get diagnostics v_n = row_count;
  if v_n = 0 or v_n <> jsonb_array_length(p_cambios) then raise exception 'precios_cambiaron'; end if;
  insert into ajustes_precios (org_id, motivo, cambios, n) values (p_org, p_motivo, p_cambios, v_n);
  return v_n;
end $$;

-- Regresa los precios anteriores. Solo el último ajuste vigente; respeta los precios que se editaron a mano después.
create function deshacer_precios(p_id uuid) returns int
language plpgsql security invoker set search_path=public as $$
declare v ajustes_precios; v_n int;
begin
  select * into v from ajustes_precios where id = p_id and deshecho_at is null for update;
  if not found then raise exception 'ya_deshecho'; end if;
  if not can_write(v.org_id) then raise exception 'sin_permiso'; end if;
  if exists (select 1 from ajustes_precios a where a.org_id = v.org_id and a.deshecho_at is null and a.created_at > v.created_at) then
    raise exception 'no_es_el_ultimo'; end if;
  update insumos i set precio = c.antes
    from jsonb_to_recordset(v.cambios) as c(id uuid, antes numeric, despues numeric)
    where i.id = c.id and i.org_id = v.org_id and i.precio = c.despues;
  get diagnostics v_n = row_count;
  update ajustes_precios set deshecho_at = now() where id = p_id;
  return v_n;
end $$;
revoke all on function aplicar_precios(uuid, text, jsonb) from public, anon;
revoke all on function deshacer_precios(uuid) from public, anon;
grant execute on function aplicar_precios(uuid, text, jsonb) to authenticated;
grant execute on function deshacer_precios(uuid) to authenticated;
