-- Agenda: visitas que duran más de un turno, clientes que no estuvieron, cupos del taller y aviso al cliente un día antes.
-- Solo agrega: las visitas guardadas quedan con un turno, como hasta ahora.
-- Para deshacer: drop trigger visitas_cabe on public.visitas; drop trigger visitas_falta on public.visitas; drop trigger visitas_avisar_cliente on public.visitas;
--   vuelva a crear horas_ocupadas (001) y recordar (020), y luego drop function privado.visita_cabe(), privado.visita_falta(), privado.manana(date), privado.ocupa(text,smallint).
--   Las columnas turnos y falto_en y la clase «cupo» pueden quedarse.

alter table public.visitas add column turnos smallint not null default 1 check (turnos between 1 and 4),
  add column falto_en timestamptz;
grant insert (turnos, responsable_id), update (turnos, falto_en) on public.visitas to authenticated;

-- Los turnos que ocupa una visita: el suyo y los que siguen el mismo día
create function privado.ocupa(h text, n smallint) returns text[]
language sql immutable set search_path = '' as $$
  select t.l[array_position(t.l, h) : array_position(t.l, h) + n - 1] from (select array['08:00','10:00','14:00','16:00'] l) t $$;

-- Dos visitas no se pueden cruzar, aunque dos personas guarden al mismo tiempo
create function privado.visita_cabe() returns trigger
language plpgsql security definer set search_path = '' as $$
declare suyos text[] := privado.ocupa(new.hora, new.turnos);
begin
  if new.estado not in ('solicitada','confirmada') then return new; end if;
  perform pg_advisory_xact_lock(hashtext('visita ' || new.fecha));
  if (new.turnos > 1 and (cardinality(suyos) < new.turnos or (extract(isodow from new.fecha) = 6 and '14:00' = any (suyos))))
     or exists (select 1 from public.visitas v where v.fecha = new.fecha and v.id <> new.id and v.estado in ('solicitada','confirmada') and privado.ocupa(v.hora, v.turnos) && suyos)
     or (auth.uid() is null and exists (select 1 from public.bloqueos b where b.fecha = new.fecha and b.hora = any (suyos))) then
    raise exception 'hora_ocupada' using errcode = 'unique_violation';
  end if;
  return new;
end $$;
create trigger visitas_cabe before insert or update of fecha, hora, turnos, estado on public.visitas for each row execute function privado.visita_cabe();

-- «No estuvo» solo vale en una visita cancelada: si se vuelve a abrir, se quita
create function privado.visita_falta() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado <> 'cancelada' then new.falto_en := null; elsif new.falto_en is not null and old.falto_en is null then new.falto_en := now(); end if;
  return new;
end $$;
create trigger visitas_falta before update on public.visitas for each row execute function privado.visita_falta();
revoke all on function privado.ocupa(text,smallint), privado.visita_cabe(), privado.visita_falta() from public, anon, authenticated;

create or replace function public.horas_ocupadas() returns table (fecha date, hora text)
language sql stable security definer set search_path = '' as $$
  with hoy as (select (now() at time zone 'America/Bogota')::date d)
  select v.fecha, t.hora from public.visitas v, hoy, unnest(privado.ocupa(v.hora, v.turnos)) t(hora)
   where v.estado in ('solicitada','confirmada') and v.fecha between hoy.d and hoy.d + 60
  union
  select b.fecha, t.hora from public.bloqueos b, hoy, unnest(array['08:00','10:00','14:00','16:00']) t(hora)
   where (b.hora is null or b.hora = t.hora) and b.fecha between hoy.d and hoy.d + 60;
$$;

-- Cuántos equipos recibe el taller en un día
insert into privado.clases (tipo, quien, modulo, aviso) values ('cupo', 'L', null, null);

-- ---------- Aviso un día antes. El sábado también avisa lo del lunes, porque el domingo no se trabaja ----------
create function privado.manana(h date) returns date[]
language sql immutable set search_path = '' as $$ select case when extract(isodow from h) = 6 then array[h + 1, h + 2] else array[h + 1] end $$;
revoke all on function privado.manana(date) from public, anon, authenticated;
create or replace function privado.recordar() returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; n integer;
begin
  if privado.apagada('avisos') then return; end if;
  insert into privado.por_avisar_cliente (telefono) select distinct p.telefono from public.visitas v join public.portales p on p.telefono = privado.tel(v.telefono) and p.activo
    join privado.avisos_cliente a on a.portal_id = p.id where v.estado = 'confirmada' and v.fecha = any (privado.manana(h));
  get diagnostics n = row_count;
  if exists (select 1 from public.visitas where estado = 'confirmada' and fecha = any (privado.manana(h)))
     or exists (select 1 from public.fichas where estado = 'activa' and ((tipo = 'preventivo' and fecha <= h + 3) or (tipo in ('contrato','curso','vehiculo','lote') and hasta between h and h + 7) or (tipo in ('porpagar','plan') and hasta <= h + 2) or (tipo = 'herramienta' and datos->>'tiene' is not null and hasta < h)))
     or exists (select 1 from public.fichas x join privado.clases k on k.tipo = x.tipo where x.estado = 'activa' and k.aviso is not null and x.hasta between h - 3 and h + k.aviso) then
    insert into privado.por_avisar (clase) values ('pendientes'); n := n + 1;
  end if;
  if n > 0 then perform privado.avisar(); end if;
end $$;

-- El cliente que activó los avisos también se entera cuando la empresa confirma, mueve o cancela su visita
create trigger visitas_avisar_cliente after update of estado, fecha, hora on public.visitas for each row
  when ((old.estado, old.fecha, old.hora) is distinct from (new.estado, new.fecha, new.hora) and new.estado <> 'terminada' and new.falto_en is null) execute function privado.avisar_cliente();
