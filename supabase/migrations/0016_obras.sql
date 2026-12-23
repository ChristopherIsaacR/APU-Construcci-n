-- Inicio con todas las obras, buscador de análisis entre obras y copia de un análisis a otra obra.
-- Todo corre con los permisos de quien lo pide: solo ve y cambia lo de su empresa.

-- Una fila por obra con sus totales. Lo entregado usa los precios guardados; lo demás, los de hoy.
create function obras_resumen() returns table (id uuid, nombre text, cliente text, ubicacion text, fecha date, conceptos int, sin_precio int, subtotal numeric, total numeric,
  entregado timestamptz, programa boolean, estimaciones int, ejecutado numeric, estimado numeric, cobrado numeric)
language sql stable security invoker set search_path=public as $$
  with p as (select * from projects order by created_at desc limit 500),
  e as materialized (select x.project_id, x.created_at, x.total, (x.datos #>> '{presupuesto,subtotal}')::numeric as subtotal, jsonb_array_length(x.datos #> '{presupuesto,conceptos}') as n
    from entregas x join p on p.id = x.project_id where x.reabierto_at is null),
  b as materialized (select i.project_id, i.apu_id, i.cantidad from budget_items i join p on p.id = i.project_id where not exists (select 1 from e where e.project_id = i.project_id)),
  pu as materialized (select d.apu_id, apu_precio_unitario(d.apu_id) as pu from (select distinct apu_id from b) d),   -- cada matriz se calcula una sola vez
  t as (select b.project_id, count(*)::int as n, (count(*) filter (where not coalesce(pu.pu, 0) > 0))::int as cero, sum(round(b.cantidad * pu.pu, 2)) as s from b join pu using (apu_id) group by 1),
  s as (select project_id, count(*)::int as n, sum(importe) as importe, sum(neto) as neto, sum(neto) filter (where pagada_at is not null) as cobrado from estimaciones group by 1)
  select p.id, p.nombre, p.cliente, p.ubicacion, p.fecha, coalesce(e.n, t.n, 0), coalesce(t.cero, 0), coalesce(e.subtotal, t.s, 0), coalesce(e.total, t.s + round(t.s * p.iva_pct / 100, 2), 0),
    e.created_at, exists (select 1 from programas g where g.project_id = p.id), coalesce(s.n, 0), coalesce(s.importe, 0), coalesce(s.neto, 0), coalesce(s.cobrado, 0)
  from p left join e on e.project_id = p.id left join t on t.project_id = p.id left join s on s.project_id = p.id
  order by p.created_at desc
$$;

-- Sin "set search_path": así Postgres la integra a la consulta y la búsqueda no se hace lenta
create function sin_acentos(t text) returns text language sql immutable as $$ select translate(lower(t), 'áéíóúüñ', 'aeiouun') $$;

-- Análisis que tienen todas las palabras, en cualquier obra o en el catálogo sin obra. No importan acentos ni mayúsculas.
create function buscar_analisis(p_q text, p_limite int default 60) returns table (project_id uuid, obra text, fecha date, entregado boolean, apu_id uuid, clave text, descripcion text, unidad text, precio numeric, hoy numeric)
language sql stable security invoker set search_path=public as $$
  with q as (select array_agg('%' || w || '%') as ws from (select w from regexp_split_to_table(regexp_replace(sin_acentos(left(p_q, 200)), '[%_\\]', ' ', 'g'), '\s+') w where w <> '' limit 10) x),
  i as materialized (select id, project_id, apu_id, clave_cliente, descripcion_cliente from budget_items),   -- una sola lectura: los permisos se revisan por renglón
  c as (
    select distinct on (b.project_id, b.apu_id) b.id, b.project_id, p.nombre as obra, p.fecha, b.apu_id, coalesce(b.clave_cliente, a.clave) as clave, coalesce(b.descripcion_cliente, a.descripcion) as descripcion, a.unidad
      from i b join apus a on a.id = b.apu_id join projects p on p.id = b.project_id, q
      where sin_acentos(concat_ws(' ', b.clave_cliente, b.descripcion_cliente, a.clave, a.descripcion)) like all (q.ws)
    union all
    select null, null, null, null, a.id, a.clave, a.descripcion, a.unidad from apus a, q
      where a.tipo = 'concepto' and sin_acentos(concat_ws(' ', a.clave, a.descripcion)) like all (q.ws) and a.id not in (select apu_id from i)),
  r as materialized (select * from c order by fecha desc nulls last, obra, clave limit least(greatest(p_limite, 1), 200)),
  e as materialized (select x.project_id, k ->> 'id' as id, (k ->> 'pu')::numeric as pu from entregas x cross join lateral jsonb_array_elements(x.datos #> '{presupuesto,conceptos}') k
    where x.reabierto_at is null and x.project_id in (select project_id from r)),
  h as materialized (select d.apu_id, apu_precio_unitario(d.apu_id) as pu from (select distinct apu_id from r) d)
  select r.project_id, r.obra, r.fecha, e.id is not null, r.apu_id, r.clave, r.descripcion, r.unidad, coalesce(e.pu, h.pu), h.pu
  from r join h using (apu_id) left join e on e.project_id = r.project_id and e.id = r.id::text
  order by r.fecha desc nulls last, r.obra, r.clave
$$;

-- Agrega un análisis a otra obra. p_copia: crea una matriz aparte, para cambiarla sin afectar a las obras que usan la original.
create function usar_analisis(p_apu uuid, p_project uuid, p_cantidad numeric, p_copia boolean) returns uuid
language plpgsql security invoker set search_path=public as $$
declare a apus; v_org uuid; v_id uuid; v_clave text; n int := 2;
begin
  select org_id into v_org from projects where id = p_project;
  select * into a from apus where id = p_apu and org_id = v_org and tipo = 'concepto';
  if a.id is null then raise exception 'ya_no_existe'; end if;
  if can_write(v_org) is not true then raise exception 'sin_permiso'; end if;
  v_id := a.id;
  if p_copia then
    loop
      v_clave := left(a.clave, 36) || '-' || n;
      exit when not exists (select 1 from apus where org_id = v_org and clave = v_clave);
      n := n + 1;
    end loop;
    insert into apus (org_id, clave, descripcion, unidad, tipo, indirecto_pct, financiamiento_pct, utilidad_pct, cargos_pct, herramienta_pct, seguridad_pct)
      values (v_org, v_clave, a.descripcion, a.unidad, a.tipo, a.indirecto_pct, a.financiamiento_pct, a.utilidad_pct, a.cargos_pct, a.herramienta_pct, a.seguridad_pct) returning id into v_id;
    insert into apu_lines (org_id, apu_id, insumo_id, sub_apu_id, cantidad) select org_id, v_id, insumo_id, sub_apu_id, cantidad from apu_lines where apu_id = a.id;
  end if;
  insert into budget_items (org_id, project_id, apu_id, cantidad) values (v_org, p_project, v_id, p_cantidad);
  return v_id;
end $$;

revoke all on function obras_resumen() from public, anon;
revoke all on function buscar_analisis(text, int) from public, anon;
revoke all on function usar_analisis(uuid, uuid, numeric, boolean) from public, anon;
grant execute on function obras_resumen() to authenticated;
grant execute on function buscar_analisis(text, int) to authenticated;
grant execute on function usar_analisis(uuid, uuid, numeric, boolean) to authenticated;
notify pgrst, 'reload schema';
