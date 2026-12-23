-- Presupuesto entregado: guarda una copia completa (conceptos, precios, totales y explosión de insumos) tal como la recibió el cliente,
-- y bloquea los cambios hasta que se reabra. Al reabrir, la entrega queda en el historial.
create table entregas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  total numeric(18,2) not null,
  datos jsonb not null,            -- { presupuesto, explosion }: lo que muestran las pantallas y los PDF
  reabierto_at timestamptz,
  foreign key (project_id, org_id) references projects(id, org_id) on delete cascade
);
create unique index entregas_vigente on entregas(project_id) where reabierto_at is null;  -- solo una vigente por presupuesto
create index entregas_project on entregas(project_id, created_at desc);
alter table entregas enable row level security;
create policy entregas_sel on entregas for select using (is_member(org_id));
create policy entregas_upd on entregas for update using (can_write(org_id)) with check (can_write(org_id));
revoke all on entregas from anon, authenticated;
grant select, update (reabierto_at) on entregas to authenticated;  -- lo entregado no se modifica; se crea solo con entregar_presupuesto()

create function entregar_presupuesto(p_project uuid, p_datos jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_org uuid; v_iva numeric; v_suma numeric; v_n int; v_id uuid;
begin
  select org_id, iva_pct into v_org, v_iva from projects where id = p_project for update;
  if not found or not can_write(v_org) then raise exception 'sin_permiso'; end if;
  if exists (select 1 from entregas where project_id = p_project and reabierto_at is null) then raise exception 'ya_entregado'; end if;
  select count(*), coalesce(sum(importe), 0) into v_n, v_suma from presupuesto_importes where project_id = p_project;
  if v_n = 0 then raise exception 'sin_conceptos'; end if;
  -- La copia debe coincidir con lo que calcula la base en este momento (por si algo cambió mientras se preparaba)
  if (round((p_datos #>> '{presupuesto,subtotal}')::numeric, 2) = v_suma
      and round((p_datos #>> '{explosion,venta}')::numeric, 2) = v_suma
      and (p_datos #>> '{presupuesto,proyecto,iva_pct}')::numeric = v_iva
      and jsonb_array_length(p_datos #> '{presupuesto,conceptos}') = v_n) is not true then raise exception 'presupuesto_cambio'; end if;
  insert into entregas (org_id, project_id, total, datos) values (v_org, p_project, (p_datos #>> '{presupuesto,total}')::numeric, p_datos) returning id into v_id;
  return v_id;
end $$;
revoke all on function entregar_presupuesto(uuid, jsonb) from public, anon;
grant execute on function entregar_presupuesto(uuid, jsonb) to authenticated;

-- Bloqueo: aplica desde cualquier pantalla o pestaña vieja. El id va en el mensaje para que la app regrese al presupuesto.
create function bloquear_entregado() returns trigger language plpgsql security definer set search_path=public as $$
declare v_p uuid;
begin
  if pg_trigger_depth() > 1 then return coalesce(new, old); end if;  -- borrados en cascada
  if tg_table_name = 'projects' then v_p := old.id;
  else
    v_p := case when tg_op = 'INSERT' then new.project_id else old.project_id end;
    if tg_op = 'UPDATE' then
      if new.project_id <> old.project_id then raise exception 'No se puede mover a otro presupuesto'; end if;
    end if;
    perform 1 from projects where id = v_p for share;                -- espera si en este momento se está entregando
  end if;
  if exists (select 1 from entregas where project_id = v_p and reabierto_at is null) then raise exception 'presupuesto_entregado:%', v_p; end if;
  return coalesce(new, old);
end $$;
create trigger t_entregado before update or delete on projects for each row execute function bloquear_entregado();
create trigger t_entregado before insert or update or delete on budget_items for each row execute function bloquear_entregado();
create trigger t_entregado before insert or update or delete on partidas for each row execute function bloquear_entregado();
