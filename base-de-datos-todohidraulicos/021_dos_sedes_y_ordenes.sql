-- Las dos sedes en órdenes, visitas, caja y empleados; y más datos, firmas y controles en cada orden. Solo agrega: no borra ni cambia lo guardado.
-- Todo lo que ya existe queda en la sede de Neiva (Calle 2), que era la única.
-- Para deshacer (no borra órdenes ni pagos): drop trigger ordenes_fecha_movida on public.ordenes; drop function privado.fecha_movida(), public.sede_empleado(text,text), privado.sede_empleado(text,text);
--   vuelva a crear cambio_orden (010), acta (017), acceso, equipo y equipo_trabajo (012), solicitar_visita (001) y consultar_orden (009). Las columnas nuevas pueden quedarse: tienen valor por defecto.
alter table privado.administradores add column sede text not null default 'neiva' check (sede in ('neiva','sur'));
-- La sede de quien tiene la sesión abierta
create function privado.mi_sede() returns text
language sql stable security definer set search_path = '' as $$ select coalesce((select y.sede from privado.yo() y), 'neiva') $$;
revoke all on function privado.mi_sede() from public;
grant execute on function privado.mi_sede() to authenticated, service_role;

alter table public.ordenes
  add column sede text not null default privado.mi_sede() check (sede in ('neiva','sur')),
  add column entrega_sede text check (entrega_sede in ('neiva','sur')),
  add column datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and octet_length(datos::text) <= 6000);
alter table public.visitas add column sede text not null default privado.mi_sede() check (sede in ('neiva','sur'));
alter table public.pagos add column sede text not null default privado.mi_sede() check (sede in ('neiva','sur'));
alter table public.gastos add column sede text not null default privado.mi_sede() check (sede in ('neiva','sur'));
alter table public.movimientos add column sede text not null default privado.mi_sede() check (sede in ('neiva','sur'));
grant insert (sede, entrega_sede, datos), update (sede, entrega_sede, datos) on public.ordenes to authenticated;
grant insert (sede), update (sede) on public.visitas to authenticated;
grant insert (sede) on public.pagos to authenticated;
grant insert (sede) on public.gastos to authenticated;
grant insert (sede) on public.movimientos to authenticated;

create or replace function privado.cambio_orden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if privado.rol() = 'tecnico' then
    if (new.valor, new.tecnico_id, new.prioridad, new.prometida, new.vence, new.ubicacion, new.factura, new.sede, new.entrega_sede, new.datos)
         is distinct from (old.valor, old.tecnico_id, old.prioridad, old.prometida, old.vence, old.ubicacion, old.factura, old.sede, old.entrega_sede, old.datos)
       or (new.estado is distinct from old.estado and (new.estado not in ('diagnostico','reparacion','listo') or old.estado in ('entregado','anulado'))) then
      raise exception 'sin_permiso' using errcode = '42501';
    end if;
  end if;
  if new.valor is distinct from old.valor and privado.pagado(new.id) > coalesce(new.valor, 0) then
    raise exception 'menor_que_pagos' using errcode = 'P0001';
  end if;
  if new.estado = 'anulado' and old.estado <> 'anulado' and privado.pagado(new.id) > 0 then
    raise exception 'tiene_pagos' using errcode = 'P0001';
  end if;
  new.actualizada_en := now();
  if new.estado is distinct from old.estado then
    new.entregada_en := case when new.estado = 'entregado' then now() end;
  end if;
  return new;
end $$;

-- ---------- Registros nuevos de la orden: permiso para desarmar, medidas del cilindro, pasos de una guía y cambios de la fecha prometida ----------
alter table public.actas drop constraint actas_tipo_check, drop constraint actas_firma;
alter table public.actas
  add constraint actas_tipo_check check (tipo in ('recibe','entrega','revision','presion','calidad','seguridad','tiempo','externo','garantia','camino','llegada','informe','mensaje','pausa','desarme','medidas','paso','fecha')),
  add constraint actas_firma check (tipo not in ('recibe','entrega','desarme') or (char_length(datos->>'nombre') between 2 and 120 and char_length(datos->>'trazo') between 12 and 50000 and datos->>'trazo' ~ '^M[ML0-9 .-]+$') is true),
  add constraint actas_paso check (tipo <> 'paso' or (char_length(datos->>'paso') between 1 and 300) is true);
create or replace function privado.acta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- La historia de la fecha la escribe solo el sistema
    if new.tipo = 'fecha' and pg_trigger_depth() < 2 then raise exception 'sin_permiso' using errcode = '42501'; end if;
    if new.tipo = 'tiempo' then new.datos := jsonb_strip_nulls(jsonb_build_object('inicio', now(), 'nota', left(new.datos->>'nota', 200), 'tarea', left(new.datos->>'tarea', 40)));
    elsif new.tipo = 'pausa' then new.datos := jsonb_build_object('inicio', now(), 'motivo', new.datos->>'motivo', 'nota', left(new.datos->>'nota', 200));
    elsif new.tipo = 'mensaje' then new.datos := jsonb_build_object('texto', trim(new.datos->>'texto'));
    elsif new.tipo = 'calidad' and privado.rol() = 'tecnico' and exists (select 1 from public.ordenes where id = new.orden_id and tecnico_id = auth.uid()) then
      raise exception 'otra_persona' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
  if new.anulado_en is not null then
    if old.tipo = 'fecha' then raise exception 'acta_cerrada' using errcode = 'P0001'; end if;
    new.anulado_en := now(); new.datos := old.datos;
  elsif old.tipo in ('tiempo','pausa') and old.datos->>'fin' is null then new.datos := old.datos || jsonb_build_object('fin', now());
  elsif old.tipo = 'externo' and old.datos->>'volvio' is null then new.datos := old.datos || jsonb_build_object('volvio', now());
  else raise exception 'acta_cerrada' using errcode = 'P0001';
  end if;
  return new;
end $$;
create function privado.fecha_movida() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.actas (tipo, orden_id, datos) values ('fecha', new.id, jsonb_build_object('antes', old.prometida, 'ahora', new.prometida));
  return null;
end $$;
revoke all on function privado.fecha_movida() from public;
create trigger ordenes_fecha_movida after update of prometida on public.ordenes for each row
  when (old.prometida is not null and new.prometida is distinct from old.prometida) execute function privado.fecha_movida();

-- ---------- Libretas nuevas ----------
insert into privado.clases (tipo, quien, modulo, aviso) values
  ('alertacliente', 'O', 'clientes', null), ('clienteunido', 'O', 'clientes', null), ('turnollegada', 'O', 'equipos', null), ('tiemponormal', 'L', 'equipos', null),
  ('guiapasos', 'L', 'equipos', null), ('subtrabajo', 'T', 'equipos', null), ('fuerahorario', 'T', 'equipos', null), ('entregaparcial', 'O', 'equipos', null),
  ('piezascambiadas', 'T', 'equipos', null), ('abandonado', 'O', 'equipos', 0), ('arqueo', 'O', 'gastos', null), ('ajuste', 'L', null, null), ('borrador', 'P', null, null);

-- ---------- Empleados por sede ----------
create or replace function privado.acceso() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('cargo', y.rol, 'nivel', coalesce(y.nivel, privado.nivel(y.rol)), 'permisos', y.permisos, 'sede', y.sede) from privado.yo() y where y.rol is not null $$;
drop function public.equipo_trabajo();
drop function privado.equipo();
create function privado.equipo() returns table (id uuid, correo text, nombre text, rol text, activo boolean, nivel text, permisos text[], sede text)
language sql stable security definer set search_path = '' as $$
  select u.id, a.correo, a.nombre, a.rol, a.activo, a.nivel, a.permisos, a.sede
    from privado.administradores a left join auth.users u on lower(u.email) = a.correo
   where privado.es_equipo() order by a.activo desc, coalesce(a.nombre, a.correo);
$$;
create function public.equipo_trabajo() returns table (id uuid, correo text, nombre text, rol text, activo boolean, nivel text, permisos text[], sede text)
language sql stable security invoker set search_path = '' as $$ select * from privado.equipo() $$;
create function privado.sede_empleado(p_correo text, p_sede text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.cargo() is distinct from 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update privado.administradores set sede = p_sede where correo = lower(trim(p_correo));
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
end $$;
create function public.sede_empleado(p_correo text, p_sede text) returns void
language sql security invoker set search_path = '' as $$ select privado.sede_empleado(p_correo, p_sede) $$;
revoke all on function privado.equipo(), public.equipo_trabajo(), privado.sede_empleado(text,text), public.sede_empleado(text,text) from public, anon;
grant execute on function privado.equipo(), public.equipo_trabajo(), privado.sede_empleado(text,text), public.sede_empleado(text,text) to authenticated;

-- ---------- La página: el cliente escoge sede al pedir la visita y sabe dónde recoger ----------
drop function public.solicitar_visita(date,text,text,text,text,text,boolean,text,text,double precision,double precision,integer);
create function public.solicitar_visita(
  p_fecha date, p_hora text, p_nombre text, p_telefono text, p_equipo text, p_falla text, p_autorizo boolean,
  p_correo text default null, p_lugar text default null,
  p_latitud double precision default null, p_longitud double precision default null, p_precision integer default null, p_sede text default 'neiva'
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  tel text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  cod text;
begin
  if p_autorizo is not true then raise exception 'falta_autorizacion'; end if;
  if p_fecha is null or p_fecha <= hoy or p_fecha > hoy + 60 or extract(isodow from p_fecha) = 7
     or (extract(isodow from p_fecha) = 6 and p_hora not in ('08:00','10:00')) then
    raise exception 'dia_no_disponible';
  end if;
  delete from privado.intentos where en < now() - interval '1 day';
  if (select count(*) from privado.intentos where huella = marca and en > now() - interval '1 hour') >= 5
     or (select count(*) from privado.intentos where en > now() - interval '1 hour') >= 40
     or (select count(*) from public.visitas v where regexp_replace(v.telefono, '\D', '', 'g') = tel
          and v.estado in ('solicitada','confirmada') and v.fecha >= hoy) >= 3 then
    raise exception 'demasiadas_solicitudes';
  end if;
  if exists (select 1 from public.bloqueos b where b.fecha = p_fecha and (b.hora is null or b.hora = p_hora)) then
    raise exception 'hora_ocupada';
  end if;
  begin
    insert into public.visitas (fecha, hora, nombre, telefono, correo, lugar, latitud, longitud, precision_m, equipo, falla, autorizo_datos_en, sede)
    values (p_fecha, p_hora, trim(p_nombre), trim(p_telefono), nullif(trim(p_correo), ''), nullif(trim(p_lugar), ''),
            p_latitud, p_longitud, p_precision, trim(p_equipo), trim(p_falla), now(), coalesce(p_sede, 'neiva'))
    returning codigo into cod;
  exception
    when unique_violation then raise exception 'hora_ocupada';
    when check_violation or not_null_violation then raise exception 'datos_invalidos';
  end;
  insert into privado.intentos (huella) values (marca);
  return cod;
end $$;
revoke all on function public.solicitar_visita(date,text,text,text,text,text,boolean,text,text,double precision,double precision,integer,text) from public;
grant execute on function public.solicitar_visita(date,text,text,text,text,text,boolean,text,text,double precision,double precision,integer,text) to anon, authenticated;
do $$
declare d text := pg_get_functiondef('public.consultar_orden(bigint,text)'::regprocedure); n text;
begin
  n := replace(d, '''entregada'', o.entregada_en)', '''entregada'', o.entregada_en, ''sede'', coalesce(o.entrega_sede, o.sede))');
  if n = d then raise exception 'consultar_orden cambió: revise la migración'; end if;
  execute n;
end $$;
