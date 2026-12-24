-- Porcentajes por obra (null = los de cada matriz)
alter table projects add column indirecto_pct numeric(6,3) check (indirecto_pct between 0 and 100),
  add column financiamiento_pct numeric(6,3) check (financiamiento_pct between 0 and 100),
  add column utilidad_pct numeric(6,3) check (utilidad_pct between 0 and 100),
  add column cargos_pct numeric(6,3) check (cargos_pct between 0 and 100);

create function apu_pu_obra(p_apu uuid, p_project uuid) returns numeric language sql stable security invoker set search_path=public as $$
  select round(apu_costo_directo_en(a.id, p.lista_id)
    *(1+coalesce(p.indirecto_pct,a.indirecto_pct)/100)*(1+coalesce(p.financiamiento_pct,a.financiamiento_pct)/100)
    *(1+coalesce(p.utilidad_pct,a.utilidad_pct)/100)*(1+coalesce(p.cargos_pct,a.cargos_pct)/100),2)
  from apus a, projects p where a.id=p_apu and p.id=p_project $$;

create or replace view presupuesto_importes with (security_invoker=true) as
  select b.id, b.org_id, b.project_id, b.apu_id, b.cantidad, x.pu, round(b.cantidad*x.pu,2) importe
  from budget_items b cross join lateral (select apu_pu_obra(b.apu_id, b.project_id) pu offset 0) x;

create or replace function indirectos_matrices(p_project uuid) returns jsonb
language plpgsql stable security invoker set search_path=public as $$
begin
  if exists (select 1 from presupuesto_importes where project_id=p_project and pu is null) then raise exception 'sin_precio'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('apu_id', a.id, 'clave', a.clave, 'descripcion', a.descripcion, 'pct', a.indirecto_pct,
           'costo', c.costo, 'importe', b.cantidad * c.costo, 'otros', o.nombres) order by b.orden, a.clave), '[]')
  from (select apu_id, sum(cantidad) cantidad, min(nullif(orden, 0)) orden from budget_items where project_id = p_project group by apu_id) b
  join apus a on a.id = b.apu_id join projects pr on pr.id = p_project
  cross join lateral (select apu_costo_directo_en(a.id, pr.lista_id) costo offset 0) c
  cross join lateral (select coalesce(jsonb_agg(distinct p.nombre), '[]') nombres from budget_items x join projects p on p.id = x.project_id
    where x.apu_id = a.id and x.project_id <> p_project
      and not exists (select 1 from entregas e where e.project_id = p.id and e.reabierto_at is null)) o);
end $$;

-- La base guarda las matrices tal como estaban al entregar y comprueba el total
alter table entregas add column matrices jsonb;
create function completar_entrega() returns trigger language plpgsql security definer set search_path=public as $$
declare pr projects; v_suma numeric;
begin
  select * into pr from projects where id = new.project_id;
  select sum(importe) into v_suma from presupuesto_importes where project_id = new.project_id;
  if abs(new.total - (v_suma + round(v_suma*pr.iva_pct/100,2))) > 0.011 then raise exception 'presupuesto_cambio'; end if;
  with recursive t(id) as (
    select apu_id from budget_items where project_id = new.project_id
    union select l.sub_apu_id from apu_lines l join t on l.apu_id = t.id where l.sub_apu_id is not null)
  select jsonb_agg(to_jsonb(a) || jsonb_build_object('costo_directo', apu_costo_directo_en(a.id, pr.lista_id), 'renglones',
      (select jsonb_agg(jsonb_build_object('cantidad', l.cantidad, 'sub_apu_id', l.sub_apu_id, 'clave', i.clave, 'descripcion', i.descripcion,
          'unidad', i.unidad, 'tipo', i.tipo, 'fsr', i.fsr, 'precio', case when pr.lista_id is null then i.precio else p.precio end))
       from apu_lines l left join insumos i on i.id = l.insumo_id left join precios p on p.lista_id = pr.lista_id and p.insumo_id = i.id
       where l.apu_id = a.id)))
    into new.matrices from apus a where a.id in (select id from t);
  return new;
end $$;
create trigger t_snapshot before insert on entregas for each row execute function completar_entrega();
notify pgrst, 'reload schema';
