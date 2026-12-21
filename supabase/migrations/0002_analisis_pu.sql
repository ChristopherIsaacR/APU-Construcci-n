-- 0002: análisis de precio unitario completo
-- FSR en mano de obra, herramienta menor y equipo de seguridad como % de la mano de obra,
-- matrices básicas y cuadrillas (matrices que se usan dentro de otras).
-- Todo es aditivo: el código anterior sigue funcionando con este esquema.

-- FSR (factor de salario real): el costo real de la mano de obra es precio (salario base) × FSR
alter table insumos add column if not exists fsr numeric(6,4) not null default 1 check (fsr between 1 and 5);

-- Tipo de matriz: concepto (va al presupuesto), básico (mortero, concreto hecho en obra), cuadrilla (grupo de trabajadores)
do $$ begin create type apu_tipo as enum ('concepto','basico','cuadrilla'); exception when duplicate_object then null; end $$;
alter table apus
  add column if not exists tipo apu_tipo not null default 'concepto',
  add column if not exists herramienta_pct numeric(6,3) not null default 0 check (herramienta_pct between 0 and 100),
  add column if not exists seguridad_pct numeric(6,3) not null default 0 check (seguridad_pct between 0 and 100);

-- Un renglón de matriz es un insumo O una matriz básica/cuadrilla
alter table apu_lines alter column insumo_id drop not null;
alter table apu_lines add column if not exists sub_apu_id uuid;
alter table apu_lines add constraint apu_lines_sub_fk foreign key (sub_apu_id, org_id) references apus(id, org_id);  -- sin cascada: no deja borrar un básico en uso
alter table apu_lines add constraint apu_lines_uno check ((insumo_id is null) <> (sub_apu_id is null));
alter table apu_lines add constraint apu_lines_no_self check (sub_apu_id is distinct from apu_id);
-- Más decimales en la cantidad: los rendimientos (1/12 jor por m2) no deben perder precisión
alter table apu_lines alter column cantidad type numeric(18,10);
create index if not exists apu_lines_apu_idx on apu_lines(apu_id);
create index if not exists apu_lines_sub_idx on apu_lines(sub_apu_id) where sub_apu_id is not null;

-- Evita ciclos: A usa B y B usa A (directa o indirectamente)
create or replace function apu_lines_sin_ciclos() returns trigger language plpgsql security invoker set search_path=public as $$
begin
  if new.sub_apu_id is null then return new; end if;
  if exists (
    with recursive t(id) as (
      select new.sub_apu_id
      union
      select l.sub_apu_id from apu_lines l join t on l.apu_id = t.id where l.sub_apu_id is not null)
    select 1 from t where id = new.apu_id) then
    raise exception 'No se puede: la matriz quedaría usándose a sí misma';
  end if;
  return new;
end $$;
drop trigger if exists t_apu_lines_ciclos on apu_lines;
create trigger t_apu_lines_ciclos before insert or update on apu_lines for each row execute function apu_lines_sin_ciclos();

-- Costo directo:
--   insumos: cantidad × precio (× FSR si es mano de obra)
--   básicos y cuadrillas: cantidad × su costo directo (sin sobrecostos)
--   + herramienta menor y equipo de seguridad: % sobre la mano de obra (insumos de mano de obra + cuadrillas)
create or replace function apu_costo_directo(p_apu uuid) returns numeric language plpgsql stable security invoker set search_path=public as $$
declare v_base numeric; v_mo numeric; v_pct numeric;
begin
  select herramienta_pct + seguridad_pct into v_pct from apus where id = p_apu;
  if not found then return 0; end if;
  select coalesce(sum(c.importe), 0), coalesce(sum(c.importe) filter (where c.es_mo), 0) into v_base, v_mo
  from (
    select l.cantidad * case when l.insumo_id is not null
                             then i.precio * case when i.tipo = 'mano_obra' then i.fsr else 1 end
                             else apu_costo_directo(l.sub_apu_id) end as importe,
           (i.tipo = 'mano_obra' or s.tipo = 'cuadrilla') as es_mo
    from apu_lines l
    left join insumos i on i.id = l.insumo_id
    left join apus s on s.id = l.sub_apu_id
    where l.apu_id = p_apu) c;
  return round(v_base + v_mo * v_pct / 100, 4);
end $$;
-- apu_precio_unitario() no cambia: sigue aplicando los sobrecostos sobre apu_costo_directo()
