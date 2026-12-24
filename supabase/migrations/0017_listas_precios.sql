create table listas_precios (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations on delete cascade,
  region text not null check (region in ('puebla','tlaxcala')), nombre text not null check (length(nombre) between 1 and 80),
  created_at timestamptz not null default now(), publicada_at timestamptz, unique(id,org_id), unique(org_id,region,nombre));
create table precios (
  lista_id uuid not null, org_id uuid not null, insumo_id uuid not null,
  precio numeric(14,4) not null check (precio > 0), proveedor text, referencia text, cotizado_el date,
  primary key (lista_id, insumo_id),
  foreign key (lista_id,org_id) references listas_precios(id,org_id) on delete cascade,
  foreign key (insumo_id,org_id) references insumos(id,org_id));
alter table projects add column lista_id uuid, add constraint projects_lista_fk foreign key (lista_id,org_id) references listas_precios(id,org_id);
do $$ declare t text; begin foreach t in array array['listas_precios','precios'] loop
  execute format('alter table %I enable row level security', t);
  execute format('create policy %1$s_sel on %1$s for select using (is_member(org_id))', t);
  execute format('create policy %1$s_mod on %1$s for all using (can_write(org_id)) with check (can_write(org_id))', t);
  execute format('revoke all on %I from anon', t);
  execute format('grant select, insert, update, delete on %I to authenticated', t);
end loop; end $$;

-- Publicada: se pueden agregar precios que faltaban, pero no cambiar ni borrar los que ya tiene
create function proteger_lista() returns trigger language plpgsql set search_path=public as $$
begin
  if tg_table_name = 'listas_precios' then
    if old.publicada_at is not null then raise exception 'lista_publicada'; end if;
  elsif pg_trigger_depth() = 1 and exists (select 1 from listas_precios where id = old.lista_id and publicada_at is not null) then
    raise exception 'lista_publicada';
  end if;
  return coalesce(new, old);
end $$;
create trigger t_pub before update or delete on listas_precios for each row execute function proteger_lista();
create trigger t_pub before update or delete on precios for each row execute function proteger_lista();

-- Costo con los precios de una lista (null = lista del catálogo). Devuelve null si falta algún precio.
create function apu_costo_directo_en(p_apu uuid, p_lista uuid) returns numeric language plpgsql stable security invoker set search_path=public as $$
declare v_base numeric; v_mo numeric; v_pct numeric; v_faltan int;
begin
  if p_lista is null then return apu_costo_directo(p_apu); end if;
  select herramienta_pct + seguridad_pct into v_pct from apus where id = p_apu;
  select coalesce(sum(c.importe),0), coalesce(sum(c.importe) filter (where c.es_mo),0), count(*) filter (where c.importe is null)
    into v_base, v_mo, v_faltan from (
    select l.cantidad * case when l.insumo_id is not null then p.precio * case when i.tipo='mano_obra' then i.fsr else 1 end
                             else apu_costo_directo_en(l.sub_apu_id, p_lista) end as importe,
           (i.tipo='mano_obra' or s.tipo='cuadrilla') as es_mo
    from apu_lines l left join insumos i on i.id=l.insumo_id left join apus s on s.id=l.sub_apu_id
    left join precios p on p.lista_id=p_lista and p.insumo_id=l.insumo_id
    where l.apu_id=p_apu) c;
  if v_faltan > 0 then return null; end if;
  return round(v_base + v_mo * v_pct / 100, 4);
end $$;

create or replace view presupuesto_importes with (security_invoker=true) as
  select b.id, b.org_id, b.project_id, b.apu_id, b.cantidad, x.pu, round(b.cantidad*x.pu,2) importe
  from budget_items b join projects pr on pr.id=b.project_id join apus a on a.id=b.apu_id
  cross join lateral (select round(apu_costo_directo_en(a.id, pr.lista_id)*(1+a.indirecto_pct/100)*(1+a.financiamiento_pct/100)*(1+a.utilidad_pct/100)*(1+a.cargos_pct/100),2) pu offset 0) x;

create function exigir_precios() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if exists (select 1 from presupuesto_importes where project_id=new.project_id and pu is null) then raise exception 'sin_precio'; end if;
  return new;
end $$;
create trigger t_precios before insert on entregas for each row execute function exigir_precios();
notify pgrst, 'reload schema';
