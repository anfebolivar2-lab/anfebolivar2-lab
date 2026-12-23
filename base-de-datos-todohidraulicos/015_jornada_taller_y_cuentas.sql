-- Más clases de fichas: trabajo interno, kits, cuentas por pagar, créditos, vehículos y registros del personal.
-- La jornada la marca cada persona y la hora la pone el servidor. Solo agrega: no borra ni cambia datos.
-- Para deshacer: anule las fichas de estas clases; quite el disparador fichas_propias, la regla fichas_propias, el índice fichas_jornada
-- y la función privado.ficha_propia(); y vuelva a crear escribe_ficha y ve_ficha (009), fichas_crear (009), fichas_permiso (012) y recordar (010).
alter table public.fichas drop constraint fichas_tipo_check, drop constraint fichas_datos_check;
alter table public.fichas
  add constraint fichas_tipo_check check (tipo in ('proveedor','compra','herramienta','preventivo','contrato','turno','curso','espera','meta','compatible','caja',
    'torno','pieza','labor','plantilla','plano','kit','apartado','lote','porpagar','plan','credito','vehiculo','tarea','anticipo','dotacion','charla','accidente','jornada')),
  add constraint fichas_datos_check check (jsonb_typeof(datos) = 'object' and length(datos::text) <= case when tipo = 'dotacion' then 52000 else 8000 end),
  add constraint fichas_firma check (tipo <> 'dotacion' or (char_length(datos->>'trazo') between 12 and 50000 and datos->>'trazo' ~ '^M[ML0-9 .-]+$') is true),
  add constraint fichas_enlace check (tipo <> 'plano' or (char_length(datos->>'enlace') between 12 and 500 and datos->>'enlace' ~ '^https://[^\s<>"]+$') is true);
-- Cada persona tiene una sola jornada abierta
create unique index fichas_jornada on public.fichas (persona_id) where tipo = 'jornada' and estado = 'activa';

create or replace function privado.escribe_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.rol() = 'administrador'
    or (privado.rol() = 'recepcion' and t in ('proveedor','compra','herramienta','preventivo','contrato','espera','compatible','caja','torno','pieza','labor','plantilla','plano','kit','apartado','lote','porpagar','plan','credito','vehiculo','tarea','charla'))
    or (privado.rol() = 'tecnico' and t = 'pieza'), false) $$;
create or replace function privado.ve_ficha(t text, persona uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.escribe_ficha(t) or (privado.rol() is not null and (t in ('herramienta','compatible','plantilla','plano','kit','charla')
    or (t in ('turno','curso','torno','labor','tarea','anticipo','dotacion','accidente','jornada') and persona = auth.uid()))), false) $$;

create function privado.ficha_propia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); escribe boolean := privado.escribe_ficha(new.tipo); i jsonb; lugar jsonb;
begin
  if yo is null then return new; end if;
  if tg_op = 'UPDATE' and new.tipo <> old.tipo then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if new.tipo = 'jornada' then
    if new.datos->'lugar' is not null and jsonb_typeof(new.datos->'lugar') = 'object' then
      lugar := jsonb_build_object('a', round((new.datos->'lugar'->>'a')::numeric, 6), 'o', round((new.datos->'lugar'->>'o')::numeric, 6), 'm', round((new.datos->'lugar'->>'m')::numeric));
      if (lugar->>'a')::numeric not between -90 and 90 or (lugar->>'o')::numeric not between -180 and 180 then raise exception 'lugar' using errcode = '23514'; end if;
    end if;
    new.titulo := 'Jornada'; new.hasta := null;
    if tg_op = 'INSERT' then
      new.persona_id := yo; new.fecha := (now() at time zone 'America/Bogota')::date;
      new.datos := jsonb_strip_nulls(jsonb_build_object('entra', now(), 'lugar', lugar));
      return new;
    end if;
    new.persona_id := old.persona_id; new.fecha := old.fecha;
    if old.estado = 'anulada' then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
    if new.estado = 'anulada' then
      if not escribe then raise exception 'sin_permiso' using errcode = '42501'; end if;
      new.datos := old.datos;
    elsif new.datos->>'corrige' = 'si' then
      if not escribe then raise exception 'sin_permiso' using errcode = '42501'; end if;
      if ((new.datos->>'sale')::timestamptz > (new.datos->>'entra')::timestamptz and (new.datos->>'sale')::timestamptz <= least(now(), (new.datos->>'entra')::timestamptz + interval '24 hours')
          and ((new.datos->>'entra')::timestamptz at time zone 'America/Bogota')::date = old.fecha) is not true then raise exception 'horas' using errcode = 'P0001'; end if;
      new.datos := old.datos || jsonb_build_object('entra', (new.datos->>'entra')::timestamptz, 'sale', (new.datos->>'sale')::timestamptz, 'corrigio', yo);
      new.estado := 'cerrada';
    elsif old.estado = 'activa' and old.persona_id = yo and new.estado = 'cerrada' then
      new.datos := old.datos || jsonb_strip_nulls(jsonb_build_object('sale', now(), 'lugar2', lugar));
    else raise exception 'sin_permiso' using errcode = '42501'; end if;
    return new;
  end if;
  if new.tipo = 'dotacion' and tg_op = 'UPDATE' then
    if old.estado <> 'activa' or new.estado <> 'anulada' then raise exception 'acta_cerrada' using errcode = 'P0001'; end if;
    new.titulo := old.titulo; new.persona_id := old.persona_id; new.fecha := old.fecha; new.hasta := old.hasta; new.datos := old.datos;
  end if;
  if new.tipo = 'kit' then
    if jsonb_typeof(new.datos->'items') is distinct from 'array' or jsonb_array_length(new.datos->'items') not between 1 and 30 then raise exception 'items' using errcode = '23514'; end if;
    for i in select * from jsonb_array_elements(new.datos->'items') loop
      if jsonb_typeof(i) <> 'object' or jsonb_typeof(i->'c') is distinct from 'number' or (i->>'c')::numeric not between 0.01 and 99999
         or not exists (select 1 from public.productos where id::text = i->>'p') then raise exception 'items' using errcode = '23514'; end if;
    end loop;
  end if;
  if not escribe then
    if tg_op = 'INSERT' then
      if new.tipo <> 'accidente' then raise exception 'sin_permiso' using errcode = '42501'; end if;
      new.persona_id := yo;
    else
      -- Quien tiene la tarea solo puede darla por hecha
      if new.tipo not in ('tarea','torno') or old.persona_id is distinct from yo or old.estado <> 'activa' or new.estado <> 'cerrada' then raise exception 'sin_permiso' using errcode = '42501'; end if;
      new.titulo := old.titulo; new.persona_id := old.persona_id; new.fecha := old.fecha; new.hasta := old.hasta;
      new.datos := old.datos || jsonb_build_object('hecha', now());
    end if;
  end if;
  return new;
end $$;
revoke all on function privado.ficha_propia() from public;
create trigger fichas_propias before insert or update on public.fichas for each row execute function privado.ficha_propia();

drop policy fichas_crear on public.fichas;
create policy fichas_crear on public.fichas for insert to authenticated with check (
  case when tipo in ('jornada','accidente') then (select privado.rol()) is not null and persona_id = (select auth.uid()) else privado.escribe_ficha(tipo) end);
create policy fichas_propias on public.fichas for update to authenticated
  using (tipo in ('tarea','torno','jornada') and persona_id = (select auth.uid()) and (select privado.rol()) is not null)
  with check (tipo in ('tarea','torno','jornada') and persona_id = (select auth.uid()) and (select privado.rol()) is not null);
create function privado.permiso_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when t in ('proveedor','compra','herramienta','compatible','kit','apartado','lote') then privado.puede('inventario')
    when t in ('preventivo','contrato','espera','torno','pieza','labor','plantilla','plano') then privado.puede('equipos')
    when t in ('porpagar','plan','credito') then privado.puede('dinero')
    when t in ('caja','vehiculo') then privado.puede('gastos') when t = 'meta' then privado.puede('cifras') else true end $$;
revoke all on function privado.permiso_ficha(text) from public;
grant execute on function privado.permiso_ficha(text) to authenticated;
drop policy fichas_permiso on public.fichas;
create policy fichas_permiso on public.fichas as restrictive for all to authenticated using (privado.permiso_ficha(tipo)) with check (privado.permiso_ficha(tipo));

-- El recordatorio de la mañana también mira cuentas por pagar, planes de pago, vehículos y lotes
create or replace function privado.recordar() returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date;
begin
  if exists (select 1 from public.visitas where estado = 'confirmada' and fecha = h + 1)
     or exists (select 1 from public.fichas where estado = 'activa' and ((tipo = 'preventivo' and fecha <= h + 3) or (tipo in ('contrato','curso','vehiculo','lote') and hasta between h and h + 7) or (tipo in ('porpagar','plan') and hasta <= h + 2) or (tipo = 'herramienta' and datos->>'tiene' is not null and hasta < h))) then
    insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  end if;
end $$;
