-- Costo horario de maquinaria: los datos con que se calculó el precio por hora de cada máquina. El precio vive en el insumo, como siempre.
create table costos_horarios (
  insumo_id uuid primary key,
  org_id uuid not null,
  updated_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  datos jsonb not null,                       -- valor, vida, consumos, operador…
  costo numeric(14,4) not null check (costo > 0),
  foreign key (insumo_id, org_id) references insumos(id, org_id) on delete cascade
);
create index costos_horarios_org on costos_horarios(org_id);
alter table costos_horarios enable row level security;
create policy costos_horarios_sel on costos_horarios for select using (is_member(org_id));
create policy costos_horarios_ins on costos_horarios for insert with check (can_write(org_id));
create policy costos_horarios_upd on costos_horarios for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on costos_horarios from anon, authenticated;
grant select, insert, update on costos_horarios to authenticated;

-- Crea la máquina (p_insumo null) o le cambia el precio, y guarda sus datos: todo o nada.
-- El cambio de precio pasa por aplicar_precios: queda en "Actualizar precios de golpe" y ahí se puede deshacer.
create function guardar_costo_horario(p_org uuid, p_insumo uuid, p_clave text, p_descripcion text, p_datos jsonb, p_costo numeric, p_antes numeric) returns uuid
language plpgsql security invoker set search_path=public as $$
declare v_id uuid := p_insumo; v insumos;
begin
  if not can_write(p_org) then raise exception 'sin_permiso'; end if;
  if v_id is null then
    if exists (select 1 from insumos where org_id = p_org and clave = p_clave) then raise exception 'clave_repetida'; end if;
    insert into insumos (org_id, tipo, clave, descripcion, unidad, precio) values (p_org, 'maquinaria', p_clave, p_descripcion, 'hr', p_costo) returning id into v_id;
  else
    select * into v from insumos where id = v_id and org_id = p_org for update;
    if not found or v.tipo <> 'maquinaria' or v.precio <> p_antes then raise exception 'maquina_cambio'; end if;
    if v.precio <> p_costo then
      perform aplicar_precios(p_org, left('Costo horario: ' || v.clave, 200), jsonb_build_array(jsonb_build_object('id', v_id, 'antes', v.precio, 'despues', p_costo)));
    end if;
  end if;
  insert into costos_horarios (insumo_id, org_id, datos, costo) values (v_id, p_org, p_datos, p_costo)
    on conflict (insumo_id) do update set datos = excluded.datos, costo = excluded.costo, updated_at = now(), user_id = auth.uid();
  return v_id;
end $$;
revoke all on function guardar_costo_horario(uuid, uuid, text, text, jsonb, numeric, numeric) from public, anon;
grant execute on function guardar_costo_horario(uuid, uuid, text, text, jsonb, numeric, numeric) to authenticated;
