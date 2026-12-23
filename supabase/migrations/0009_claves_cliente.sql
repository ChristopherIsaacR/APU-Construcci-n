-- En una licitación el presupuesto se entrega con la clave y la descripción que dio el cliente, aunque el precio salga de una matriz propia.
-- Vacías = el concepto se agregó a mano: se muestran las de la matriz.
alter table budget_items
  add column clave_cliente text check (length(clave_cliente) between 1 and 40),
  add column descripcion_cliente text check (length(descripcion_cliente) between 1 and 3000);

-- Igual que en la 0008, y además guarda clave_cliente y descripcion_cliente de cada concepto
create or replace function crear_presupuesto(p_org uuid, p_datos jsonb) returns uuid
language plpgsql security invoker set search_path=public as $$
declare v_p uuid; v_n int; v_repetida text;
begin
  if not can_write(p_org) then raise exception 'sin_permiso'; end if;
  if jsonb_array_length(p_datos->'conceptos') = 0 then raise exception 'sin_conceptos'; end if;
  -- Alguien pudo crear una matriz con esa clave mientras se revisaba la vista previa
  select a.clave into v_repetida from apus a join jsonb_array_elements(p_datos->'nuevas') n on n->>'clave' = a.clave where a.org_id = p_org limit 1;
  if v_repetida is not null then raise exception 'clave_repetida:%', v_repetida; end if;

  insert into projects (org_id, nombre, cliente) values (p_org, p_datos->>'nombre', nullif(p_datos->>'cliente', '')) returning id into v_p;
  insert into partidas (org_id, project_id, nombre, orden)
    select p_org, v_p, x.nombre, x.i from jsonb_array_elements_text(p_datos->'partidas') with ordinality x(nombre, i);
  insert into apus (org_id, clave, descripcion, unidad, tipo, indirecto_pct, financiamiento_pct, utilidad_pct, cargos_pct, herramienta_pct, seguridad_pct)
    select p_org, n->>'clave', n->>'descripcion', n->>'unidad', 'concepto', p.indirecto_pct, p.financiamiento_pct, p.utilidad_pct, p.cargos_pct, p.herramienta_pct, p.seguridad_pct
    from jsonb_array_elements(p_datos->'nuevas') n,
      jsonb_to_record(p_datos->'pct') p(indirecto_pct numeric, financiamiento_pct numeric, utilidad_pct numeric, cargos_pct numeric, herramienta_pct numeric, seguridad_pct numeric);
  insert into budget_items (org_id, project_id, apu_id, cantidad, partida_id, orden, clave_cliente, descripcion_cliente)
    select p_org, v_p, a.id, (c.d->>'cantidad')::numeric, t.id, c.i, nullif(c.d->>'clave_cliente', ''), nullif(c.d->>'descripcion_cliente', '')
    from jsonb_array_elements(p_datos->'conceptos') with ordinality c(d, i)
    join apus a on a.org_id = p_org and a.tipo = 'concepto' and (a.id = (c.d->>'apu_id')::uuid or (c.d->>'apu_id' is null and a.clave = c.d->>'clave'))
    left join partidas t on t.project_id = v_p and t.orden = (c.d->>'partida')::int;
  get diagnostics v_n = row_count;
  if v_n <> jsonb_array_length(p_datos->'conceptos') then raise exception 'matriz_no_disponible'; end if;
  return v_p;
end $$;
