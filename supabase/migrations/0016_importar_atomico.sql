-- Importación de matrices en una sola transacción: se guarda todo o nada.
create or replace function importar_matrices(p_org uuid, p_matrices jsonb) returns int
language plpgsql security invoker set search_path=public as $$
declare v_esperados int; v_n int;
begin
  if can_write(p_org) is not true then raise exception 'sin_permiso'; end if;
  insert into apus (org_id, clave, descripcion, unidad, tipo)
    select p_org, m->>'clave', m->>'descripcion', m->>'unidad', (m->>'tipo')::apu_tipo from jsonb_array_elements(p_matrices) m
    on conflict (org_id, clave) do update set descripcion = excluded.descripcion, unidad = excluded.unidad, tipo = excluded.tipo;
  -- Sin renglones en el archivo = se conservan los que tenía
  delete from apu_lines l using apus a, jsonb_array_elements(p_matrices) m
    where l.apu_id = a.id and a.org_id = p_org and a.clave = m->>'clave' and jsonb_array_length(m->'lineas') > 0;
  insert into apu_lines (org_id, apu_id, insumo_id, sub_apu_id, cantidad)
    select p_org, a.id, i.id, s.id, (l->>'cantidad')::numeric
    from jsonb_array_elements(p_matrices) m
    cross join jsonb_array_elements(m->'lineas') l
    join apus a on a.org_id = p_org and a.clave = m->>'clave'
    left join insumos i on i.org_id = p_org and i.clave = l->>'clave' and not (l->>'matriz')::boolean
    left join apus s on s.org_id = p_org and s.clave = l->>'clave' and s.tipo <> 'concepto' and (l->>'matriz')::boolean
    where i.id is not null or s.id is not null;
  get diagnostics v_n = row_count;
  select coalesce(sum(jsonb_array_length(m->'lineas')), 0) into v_esperados from jsonb_array_elements(p_matrices) m;
  if v_n <> v_esperados then raise exception 'catalogo_cambio'; end if;
  return jsonb_array_length(p_matrices);
end $$;
revoke all on function importar_matrices(uuid, jsonb) from public, anon;
grant execute on function importar_matrices(uuid, jsonb) to authenticated;

-- Los cambios en renglones de matrices también quedan en la bitácora
drop trigger if exists t_a4 on apu_lines;
create trigger t_a4 after insert or update or delete on apu_lines for each row execute function log_change();
notify pgrst, 'reload schema';
