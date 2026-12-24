-- Contador diario de uso de la IA (plan gratuito de Gemini).
-- Google reinicia la cuota a medianoche hora del Pacífico, así que el "día" se cuenta en esa zona.
create table ia_uso (
  org_id uuid not null references organizations(id) on delete cascade,
  dia date not null,
  solicitudes int not null default 0 check (solicitudes >= 0),
  agotado boolean not null default false,
  primary key (org_id, dia)
);
alter table ia_uso enable row level security;
create policy ia_uso_sel on ia_uso for select using (is_member(org_id));
-- Sin políticas de escritura: solo se modifica con ia_registrar()

create function ia_dia() returns date language sql stable as
  $$ select (now() at time zone 'America/Los_Angeles')::date $$;

-- Uso de hoy (0 si aún no hay registro)
create function ia_uso_hoy(p_org uuid) returns table (solicitudes int, agotado boolean)
language sql stable security definer set search_path=public as $$
  select coalesce(max(u.solicitudes), 0), coalesce(bool_or(u.agotado), false)
  from ia_uso u where u.org_id = p_org and u.dia = ia_dia() and is_member(p_org)
$$;

-- Suma una solicitud; p_agotado marca que Google ya respondió "cuota diaria agotada"
create function ia_registrar(p_org uuid, p_agotado boolean default false) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not can_write(p_org) then raise exception 'Sin permiso'; end if;
  insert into ia_uso (org_id, dia, solicitudes, agotado) values (p_org, ia_dia(), case when p_agotado then 0 else 1 end, p_agotado)
  on conflict (org_id, dia) do update
    set solicitudes = ia_uso.solicitudes + case when p_agotado then 0 else 1 end,
        agotado = ia_uso.agotado or p_agotado;
end $$;

revoke all on function ia_registrar(uuid, boolean) from public, anon;
revoke all on function ia_uso_hoy(uuid) from public, anon;
grant execute on function ia_registrar(uuid, boolean) to authenticated;
grant execute on function ia_uso_hoy(uuid) to authenticated;
