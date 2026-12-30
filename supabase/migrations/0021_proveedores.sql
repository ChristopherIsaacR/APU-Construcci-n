create table proveedores (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations on delete cascade,
  nombre text not null check (length(nombre) between 1 and 120), unique(org_id,nombre), unique(id,org_id));
create table proveedor_precios (
  proveedor_id uuid not null, org_id uuid not null, codigo text not null,
  descripcion text not null default '', unidad text not null default '',
  precio numeric(14,4) not null check (precio > 0), cotizado_el date, referencia text,
  insumo_id uuid, factor numeric(16,8) not null default 1 check (factor > 0),  -- precio del insumo = precio × factor
  primary key (proveedor_id, codigo),
  foreign key (proveedor_id,org_id) references proveedores(id,org_id) on delete cascade,
  foreign key (insumo_id,org_id) references insumos(id,org_id) on delete set null (insumo_id));
do $$ declare t text; begin foreach t in array array['proveedores','proveedor_precios'] loop
  execute format('alter table %I enable row level security', t);
  execute format('create policy %1$s_sel on %1$s for select using (is_member(org_id))', t);
  execute format('create policy %1$s_mod on %1$s for all using (can_write(org_id)) with check (can_write(org_id))', t);
  execute format('revoke all on %I from anon', t);
  execute format('grant select, insert, update, delete on %I to authenticated', t);
end loop; end $$;
notify pgrst, 'reload schema';
