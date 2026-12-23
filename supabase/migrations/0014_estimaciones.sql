-- Estimaciones de obra: lo que se cobra en cada periodo, con los precios del presupuesto entregado.
-- Cada una parte de lo acumulado en las anteriores, por eso solo se cambia o elimina la última.
create table estimaciones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  numero int not null check (numero > 0),
  de date not null,
  a date not null check (a >= de),
  cantidades jsonb not null,           -- { id del concepto: cantidad hecha en el periodo }
  condiciones jsonb not null,          -- { anticipo_pct, retenciones: [{ nombre, tipo, valor }] }
  importe numeric(18,2) not null check (importe > 0),  -- ejecutado, sin IVA
  neto numeric(18,2) not null,         -- lo que se recibe, con IVA y descuentos
  version int not null default 1,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  pagada_at date,
  unique (project_id, numero),
  foreign key (project_id, org_id) references projects(id, org_id) on delete cascade
);
create index estimaciones_org on estimaciones(org_id);
alter table estimaciones enable row level security;
create policy estimaciones_sel on estimaciones for select using (is_member(org_id));
revoke all on estimaciones from anon, authenticated;
grant select on estimaciones to authenticated;   -- se escribe solo con las funciones de abajo

-- p_version 0 = nueva, con el número que sigue; si no, la versión que se abrió en pantalla.
create function guardar_estimacion(p_project uuid, p_numero int, p_version int, p_de date, p_a date, p_cantidades jsonb, p_condiciones jsonb, p_importe numeric, p_neto numeric) returns int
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
    insert into estimaciones (org_id, project_id, numero, de, a, cantidades, condiciones, importe, neto)
      values (v_org, p_project, p_numero, p_de, p_a, p_cantidades, p_condiciones, p_importe, p_neto) returning version into v;
  else
    update estimaciones set de = p_de, a = p_a, cantidades = p_cantidades, condiciones = p_condiciones, importe = p_importe, neto = p_neto, version = version + 1, user_id = auth.uid()
      where project_id = p_project and numero = p_numero and version = p_version and pagada_at is null returning version into v;
    if v is null then raise exception 'estimacion_cambio'; end if;
  end if;
  return v;
end $$;

create function eliminar_estimacion(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare v estimaciones;
begin
  select * into v from estimaciones where id = p_id;
  if not found or can_write(v.org_id) is not true then raise exception 'sin_permiso'; end if;
  perform 1 from projects where id = v.project_id for update;
  delete from estimaciones e where e.id = p_id and e.pagada_at is null and not exists (select 1 from estimaciones x where x.project_id = v.project_id and x.numero > v.numero);
  if not found then raise exception 'estimacion_cambio'; end if;
end $$;

create function pagar_estimacion(p_id uuid, p_fecha date) returns void language plpgsql security definer set search_path=public as $$
begin
  update estimaciones set pagada_at = p_fecha where id = p_id and can_write(org_id);
  if not found then raise exception 'sin_permiso'; end if;
end $$;
revoke all on function guardar_estimacion(uuid, int, int, date, date, jsonb, jsonb, numeric, numeric) from public, anon;
revoke all on function eliminar_estimacion(uuid) from public, anon;
revoke all on function pagar_estimacion(uuid, date) from public, anon;
grant execute on function guardar_estimacion(uuid, int, int, date, date, jsonb, jsonb, numeric, numeric) to authenticated;
grant execute on function eliminar_estimacion(uuid) to authenticated;
grant execute on function pagar_estimacion(uuid, date) to authenticated;

-- Con estimaciones, el presupuesto no se puede reabrir: cambiarían los precios con los que ya se cobró.
create function bloquear_reapertura() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.reabierto_at is null and new.reabierto_at is not null then
    perform 1 from projects where id = new.project_id for update;   -- espera si se está guardando una estimación
    if exists (select 1 from estimaciones where project_id = new.project_id) then raise exception 'tiene_estimaciones'; end if;
  end if;
  return new;
end $$;
create trigger t_reapertura before update on entregas for each row execute function bloquear_reapertura();
