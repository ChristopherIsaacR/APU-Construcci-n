-- Cotizador: lo que cobra cada proveedor por cada material. Al guardar, el precio del insumo se actualiza solo
-- y con él las matrices y las obras sin entregar. Requiere la 0006 (deshacer precios) y la 0016 (sin_acentos).
create table cotizaciones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  insumo_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  user_id uuid default auth.uid(),
  proveedor text not null check (length(proveedor) between 1 and 120),
  capturado numeric(14,4) not null check (capturado > 0),            -- como lo dijo el proveedor: $230 el bulto
  contenido numeric(18,8) not null default 1 check (contenido > 0),  -- cuántas unidades del insumo trae: un bulto = 0.05 ton
  presentacion text check (length(presentacion) between 1 and 60),
  con_iva boolean not null default false,
  precio numeric(14,4) generated always as (round(capturado / nullif(contenido, 0) / case when con_iva then 1.16 else 1 end, 4)) stored check (precio > 0),  -- por unidad del insumo, sin IVA
  fecha date not null,
  vence date check (vence >= fecha),
  nota text check (length(nota) between 1 and 300),
  foreign key (insumo_id, org_id) references insumos(id, org_id) on delete cascade
);
create index cotizaciones_insumo on cotizaciones(insumo_id);
create index cotizaciones_org on cotizaciones(org_id);
alter table cotizaciones enable row level security;
create policy cotizaciones_sel on cotizaciones for select using (is_member(org_id));
create policy cotizaciones_ins on cotizaciones for insert with check (can_write(org_id));
create policy cotizaciones_del on cotizaciones for delete using (can_write(org_id));
revoke all on cotizaciones from anon, authenticated;
grant select, insert, delete on cotizaciones to authenticated;

-- Vacío = se usa el proveedor más barato. Con nombre = siempre ese proveedor.
alter table insumos add column proveedor_fijo text check (length(proveedor_fijo) between 1 and 120);

-- La última cotización de cada proveedor para cada insumo (las anteriores quedan de historial)
create view cotizaciones_actuales with (security_invoker=true) as
  select distinct on (insumo_id, sin_acentos(proveedor)) * from cotizaciones order by insumo_id, sin_acentos(proveedor), fecha desc, created_at desc;
revoke all on cotizaciones_actuales from anon, authenticated;
grant select on cotizaciones_actuales to authenticated;

-- Pone en cada insumo el precio de su cotización vigente. Si no tiene ninguna vigente, el precio se queda como está.
-- Pasa por aplicar_precios: queda en «Últimas actualizaciones» y ahí se puede deshacer.
create function usar_cotizaciones(p_org uuid, p_insumos uuid[], p_motivo text) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare v jsonb; v_m int := 0; v_o int := 0; v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  if can_write(p_org) is not true then raise exception 'sin_permiso'; end if;
  perform 1 from insumos where org_id = p_org and id = any(p_insumos) order by id for update;
  select jsonb_agg(jsonb_build_object('id', i.id, 'antes', i.precio, 'despues', m.precio)) into v
    from (select distinct on (c.insumo_id) c.insumo_id, c.precio from cotizaciones_actuales c join insumos x on x.id = c.insumo_id
      where c.org_id = p_org and c.insumo_id = any(p_insumos) and (c.vence is null or c.vence >= v_hoy) and (x.proveedor_fijo is null or sin_acentos(x.proveedor_fijo) = sin_acentos(c.proveedor))
      order by c.insumo_id, c.precio) m join insumos i on i.id = m.insumo_id where i.precio <> m.precio;
  if v is null then return jsonb_build_object('precios', 0, 'matrices', 0, 'obras', 0); end if;
  perform aplicar_precios(p_org, left(p_motivo, 200), v);
  -- A cuántas matrices (también las que lo usan dentro de un básico) y obras sin entregar les llegó el cambio
  with recursive a as (
    select l.apu_id from apu_lines l where l.insumo_id in (select (x ->> 'id')::uuid from jsonb_array_elements(v) x)
    union select l.apu_id from apu_lines l join a on l.sub_apu_id = a.apu_id)
  select (select count(*) from a), (select count(distinct b.project_id) from budget_items b join a using (apu_id)
    where not exists (select 1 from entregas e where e.project_id = b.project_id and e.reabierto_at is null)) into v_m, v_o;
  return jsonb_build_object('precios', jsonb_array_length(v), 'matrices', v_m, 'obras', v_o);
end $$;

-- p_filas: [{insumo_id, capturado, contenido, presentacion}]. Se guarda todo o nada.
create function guardar_cotizaciones(p_org uuid, p_proveedor text, p_fecha date, p_vence date, p_con_iva boolean, p_nota text, p_filas jsonb) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare v_prov text := btrim(regexp_replace(p_proveedor, '\s+', ' ', 'g')); v_n int;
begin
  if can_write(p_org) is not true then raise exception 'sin_permiso'; end if;
  -- "ferreteria lopez" y "Ferretería López" son el mismo: se queda como se escribió la primera vez
  v_prov := coalesce((select proveedor from cotizaciones where org_id = p_org and sin_acentos(proveedor) = sin_acentos(v_prov) order by created_at limit 1), v_prov);
  insert into cotizaciones (org_id, insumo_id, proveedor, capturado, contenido, presentacion, con_iva, fecha, vence, nota)
    select p_org, i.id, v_prov, f.capturado, coalesce(f.contenido, 1), nullif(btrim(f.presentacion), ''), p_con_iva, p_fecha, p_vence, nullif(btrim(p_nota), '')
    from jsonb_to_recordset(p_filas) f(insumo_id uuid, capturado numeric, contenido numeric, presentacion text)
    join insumos i on i.id = f.insumo_id and i.org_id = p_org and i.tipo in ('material', 'herramienta', 'subcontrato');
  get diagnostics v_n = row_count;
  if v_n = 0 or v_n <> jsonb_array_length(p_filas) then raise exception 'insumo_no_disponible'; end if;
  return usar_cotizaciones(p_org, array(select (x ->> 'insumo_id')::uuid from jsonb_array_elements(p_filas) x), 'Cotización: ' || v_prov) || jsonb_build_object('guardadas', v_n);
end $$;

-- p_proveedor null = el más barato
create function elegir_proveedor(p_insumo uuid, p_proveedor text) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare v insumos;
begin
  select * into v from insumos where id = p_insumo;
  if v.id is null then raise exception 'insumo_no_disponible'; end if;
  if can_write(v.org_id) is not true then raise exception 'sin_permiso'; end if;
  if p_proveedor is not null and not exists (select 1 from cotizaciones where insumo_id = v.id and proveedor = p_proveedor) then raise exception 'cotizacion_no_existe'; end if;
  update insumos set proveedor_fijo = p_proveedor where id = v.id and proveedor_fijo is distinct from p_proveedor;
  return usar_cotizaciones(v.org_id, array[v.id], 'Cotización de ' || v.clave || ': ' || coalesce('siempre ' || p_proveedor, 'el más barato'));
end $$;

create function quitar_cotizacion(p_id uuid) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare c cotizaciones; v_clave text;
begin
  select * into c from cotizaciones where id = p_id;
  if c.id is null then raise exception 'cotizacion_no_existe'; end if;
  if can_write(c.org_id) is not true then raise exception 'sin_permiso'; end if;
  delete from cotizaciones where id = p_id;
  update insumos i set proveedor_fijo = null where i.id = c.insumo_id and sin_acentos(i.proveedor_fijo) = sin_acentos(c.proveedor)
    and not exists (select 1 from cotizaciones x where x.insumo_id = i.id and sin_acentos(x.proveedor) = sin_acentos(c.proveedor));
  select clave into v_clave from insumos where id = c.insumo_id;
  return usar_cotizaciones(c.org_id, array[c.insumo_id], 'Se quitó una cotización de ' || v_clave);
end $$;

revoke all on function usar_cotizaciones(uuid, uuid[], text) from public, anon;
revoke all on function guardar_cotizaciones(uuid, text, date, date, boolean, text, jsonb) from public, anon;
revoke all on function elegir_proveedor(uuid, text) from public, anon;
revoke all on function quitar_cotizacion(uuid) from public, anon;
grant execute on function usar_cotizaciones(uuid, uuid[], text) to authenticated;
grant execute on function guardar_cotizaciones(uuid, text, date, date, boolean, text, jsonb) to authenticated;
grant execute on function elegir_proveedor(uuid, text) to authenticated;
grant execute on function quitar_cotizacion(uuid) to authenticated;
notify pgrst, 'reload schema';
