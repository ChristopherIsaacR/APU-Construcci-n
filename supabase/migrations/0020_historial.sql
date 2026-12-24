-- Historial de cotizaciones para el agente: sale de las copias congeladas al entregar (no de precios de hoy)
create view cotizaciones_historicas with (security_invoker=true) as
  select e.org_id, e.id as entrega_id, e.created_at as entregada_el, e.reabierto_at is null as vigente,
    e.datos #>> '{presupuesto,proyecto,nombre}' as proyecto,
    c.item->>'clave' as clave, c.item->>'descripcion' as descripcion, c.item->>'unidad' as unidad,
    (c.item->>'cantidad')::numeric as cantidad, (c.item->>'pu')::numeric as pu, c.n
  from entregas e cross join lateral jsonb_array_elements(e.datos #> '{presupuesto,conceptos}') with ordinality c(item, n);
revoke all on cotizaciones_historicas from anon;
grant select on cotizaciones_historicas to authenticated;
notify pgrst, 'reload schema';
