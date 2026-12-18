-- APU multi-tenant. Todo el aislamiento se basa en RLS + FKs compuestas (id, org_id).
create extension if not exists pgcrypto;
create type org_role as enum ('admin','estimador','lector');
create type insumo_tipo as enum ('material','mano_obra','maquinaria','herramienta','subcontrato');

create table organizations(id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 2 and 120), created_at timestamptz not null default now());
create table org_members(org_id uuid not null references organizations on delete cascade, user_id uuid not null references auth.users on delete cascade, role org_role not null default 'lector', primary key(org_id,user_id));

-- Helpers (security definer evita recursión de RLS)
create function is_member(o uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from org_members where org_id=o and user_id=auth.uid()) $$;
create function can_write(o uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from org_members where org_id=o and user_id=auth.uid() and role in ('admin','estimador')) $$;
create function is_admin(o uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from org_members where org_id=o and user_id=auth.uid() and role='admin') $$;

-- Única vía para crear organización: el creador queda como admin (no hay INSERT directo)
create function create_organization(p_name text) returns uuid language plpgsql security definer set search_path=public as $$
declare v uuid; begin
  if auth.uid() is null then raise exception 'no autenticado'; end if;
  insert into organizations(name) values (p_name) returning id into v;
  insert into org_members(org_id,user_id,role) values (v,auth.uid(),'admin'); return v; end $$;

create table insumos(id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations on delete cascade,
  tipo insumo_tipo not null, clave text not null, descripcion text not null check (length(descripcion)<=300), unidad text not null,
  precio numeric(14,4) not null check (precio>=0), vigencia date, unique(id,org_id), unique(org_id,clave));
create table apus(id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations on delete cascade,
  clave text not null, descripcion text not null check (length(descripcion)<=300), unidad text not null,
  indirecto_pct numeric(6,3) not null default 0 check (indirecto_pct between 0 and 100),
  financiamiento_pct numeric(6,3) not null default 0 check (financiamiento_pct between 0 and 100),
  utilidad_pct numeric(6,3) not null default 0 check (utilidad_pct between 0 and 100),
  cargos_pct numeric(6,3) not null default 0 check (cargos_pct between 0 and 100),
  unique(id,org_id), unique(org_id,clave));
create table apu_lines(id uuid primary key default gen_random_uuid(), org_id uuid not null, apu_id uuid not null, insumo_id uuid not null,
  cantidad numeric(14,6) not null check (cantidad>=0),
  foreign key (apu_id,org_id) references apus(id,org_id) on delete cascade,        -- impide mezclar tenants
  foreign key (insumo_id,org_id) references insumos(id,org_id));
create table projects(id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations on delete cascade,
  nombre text not null check (length(nombre)<=200), created_at timestamptz not null default now(), unique(id,org_id));
create table budget_items(id uuid primary key default gen_random_uuid(), org_id uuid not null, project_id uuid not null, apu_id uuid not null,
  cantidad numeric(14,4) not null check (cantidad>=0),
  foreign key (project_id,org_id) references projects(id,org_id) on delete cascade,
  foreign key (apu_id,org_id) references apus(id,org_id));
create table audit_log(id bigserial primary key, at timestamptz not null default now(), user_id uuid default auth.uid(), org_id uuid, tabla text, op text, row_id uuid, diff jsonb);

-- Auditoría de cambios (insumos, apus, budget_items)
create function log_change() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb := to_jsonb(coalesce(new,old)); begin
  insert into audit_log(org_id,tabla,op,row_id,diff) values ((r->>'org_id')::uuid, tg_table_name, tg_op, (r->>'id')::uuid, r); return null; end $$;
create trigger t_a1 after insert or update or delete on insumos for each row execute function log_change();
create trigger t_a2 after insert or update or delete on apus for each row execute function log_change();
create trigger t_a3 after insert or update or delete on budget_items for each row execute function log_change();

-- Cálculo en servidor: CD -> +indirectos -> +financiamiento -> +utilidad -> +cargos adicionales
create function apu_costo_directo(p_apu uuid) returns numeric language sql stable security invoker set search_path=public as
$$ select coalesce(sum(l.cantidad*i.precio),0) from apu_lines l join insumos i on i.id=l.insumo_id where l.apu_id=p_apu $$;
create function apu_precio_unitario(p_apu uuid) returns numeric language sql stable security invoker set search_path=public as
$$ select round(apu_costo_directo(a.id)*(1+a.indirecto_pct/100)*(1+a.financiamiento_pct/100)*(1+a.utilidad_pct/100)*(1+a.cargos_pct/100),2)
   from apus a where a.id=p_apu $$;
create view presupuesto_importes with (security_invoker=true) as
  select b.id, b.org_id, b.project_id, b.apu_id, b.cantidad, apu_precio_unitario(b.apu_id) pu, round(b.cantidad*apu_precio_unitario(b.apu_id),2) importe from budget_items b;

-- RLS
alter table organizations enable row level security; alter table org_members enable row level security;
alter table insumos enable row level security; alter table apus enable row level security; alter table apu_lines enable row level security;
alter table projects enable row level security; alter table budget_items enable row level security; alter table audit_log enable row level security;

create policy org_sel on organizations for select using (is_member(id));
create policy org_upd on organizations for update using (is_admin(id)) with check (is_admin(id));
create policy mem_sel on org_members for select using (is_member(org_id));
create policy mem_all on org_members for all using (is_admin(org_id)) with check (is_admin(org_id));  -- solo admin cambia roles
do $$ declare t text; begin foreach t in array array['insumos','apus','apu_lines','projects','budget_items'] loop
  execute format('create policy %1$s_sel on %1$s for select using (is_member(org_id))', t);
  execute format('create policy %1$s_ins on %1$s for insert with check (can_write(org_id))', t);
  execute format('create policy %1$s_upd on %1$s for update using (can_write(org_id)) with check (can_write(org_id))', t);
  execute format('create policy %1$s_del on %1$s for delete using (can_write(org_id))', t);
end loop; end $$;
create policy audit_sel on audit_log for select using (org_id is not null and is_admin(org_id));
revoke all on audit_log from anon, authenticated; grant select on audit_log to authenticated;
revoke all on all tables in schema public from anon;   -- anon no toca nada
revoke execute on function create_organization(text) from anon;
