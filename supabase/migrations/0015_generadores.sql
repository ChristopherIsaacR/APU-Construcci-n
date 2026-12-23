-- Números generadores: las medidas que respaldan la cantidad de cada concepto en una estimación.
alter table estimaciones add column generadores jsonb not null default '{}';   -- { id del concepto: [{ ubicacion, largo, ancho, alto, factor, piezas, resta }] }

-- La misma función de la 0014, que ahora también guarda las medidas
drop function guardar_estimacion(uuid, int, int, date, date, jsonb, jsonb, numeric, numeric);
create function guardar_estimacion(p_project uuid, p_numero int, p_version int, p_de date, p_a date, p_cantidades jsonb, p_condiciones jsonb, p_importe numeric, p_neto numeric, p_generadores jsonb default '{}') returns int
language plpgsql security definer set search_path=public as $$
declare v_org uuid; v_ult int; v int;
begin
  select org_id into v_org from projects where id = p_project for update;   -- una a la vez por obra
  if v_org is null or can_write(v_org) is not true then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from entregas where project_id = p_project and reabierto_at is null) then raise exception 'sin_entregar'; end if;
  select coalesce(max(numero), 0) into v_ult from estimaciones where project_id = p_project;
  if p_numero <> v_ult + (case when p_version = 0 then 1 else 0 end) then raise exception 'estimacion_cambio'; end if;
  if exists (select 1 from estimaciones where project_id = p_project and numero < p_numero and a >= p_de) then raise exception 'fechas_encimadas'; end if;
  if p_version = 0 then
    insert into estimaciones (org_id, project_id, numero, de, a, cantidades, condiciones, importe, neto, generadores)
      values (v_org, p_project, p_numero, p_de, p_a, p_cantidades, p_condiciones, p_importe, p_neto, p_generadores) returning version into v;
  else
    update estimaciones set de = p_de, a = p_a, cantidades = p_cantidades, condiciones = p_condiciones, importe = p_importe, neto = p_neto, generadores = p_generadores, version = version + 1, user_id = auth.uid()
      where project_id = p_project and numero = p_numero and version = p_version and pagada_at is null returning version into v;
    if v is null then raise exception 'estimacion_cambio'; end if;
  end if;
  return v;
end $$;
revoke all on function guardar_estimacion(uuid, int, int, date, date, jsonb, jsonb, numeric, numeric, jsonb) from public, anon;
grant execute on function guardar_estimacion(uuid, int, int, date, date, jsonb, jsonb, numeric, numeric, jsonb) to authenticated;
notify pgrst, 'reload schema';
