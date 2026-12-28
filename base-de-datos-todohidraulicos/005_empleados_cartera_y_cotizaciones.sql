-- Empleados: nombre, cargo de técnico y acceso que se puede suspender sin borrar a nadie
alter table privado.administradores drop constraint administradores_rol_check;
alter table privado.administradores
  add constraint administradores_rol_check check (rol in ('administrador','recepcion','tecnico')),
  add column nombre text check (char_length(nombre) between 2 and 80),
  add column activo boolean not null default true;

create or replace function privado.rol() returns text
language sql stable security definer set search_path = '' as $$
  select a.rol from auth.users u
  join privado.administradores a on a.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null and a.activo;
$$;
-- «Equipo» es administración y recepción. El técnico tiene sus propias reglas
create or replace function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(privado.rol() in ('administrador','recepcion'), false) $$;

create function privado.equipo() returns table (id uuid, correo text, nombre text, rol text, activo boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, a.correo, a.nombre, a.rol, a.activo
    from privado.administradores a left join auth.users u on lower(u.email) = a.correo
   where privado.es_equipo() order by a.activo desc, coalesce(a.nombre, a.correo);
$$;
create function privado.guardar_empleado(p_correo text, p_nombre text, p_rol text, p_activo boolean, p_nuevo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(trim(p_correo));
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if c is null or c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(c) > 120 then raise exception 'correo_invalido' using errcode = '23514'; end if;
  if p_nuevo then
    insert into privado.administradores (correo, nombre, rol) values (c, trim(p_nombre), p_rol);
  else
    if c = (select lower(u.email) from auth.users u where u.id = auth.uid()) and (p_rol <> 'administrador' or not p_activo) then
      raise exception 'usted_mismo' using errcode = 'P0001';
    end if;
    update privado.administradores set nombre = trim(p_nombre), rol = p_rol, activo = p_activo where correo = c;
    if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  end if;
end $$;
revoke all on function privado.equipo(), privado.guardar_empleado(text,text,text,boolean,boolean) from public;
grant execute on function privado.equipo(), privado.guardar_empleado(text,text,text,boolean,boolean) to authenticated;
create function public.equipo_trabajo() returns table (id uuid, correo text, nombre text, rol text, activo boolean)
language sql stable security invoker set search_path = '' as $$ select * from privado.equipo() $$;
create function public.guardar_empleado(p_correo text, p_nombre text, p_rol text, p_activo boolean default true, p_nuevo boolean default false) returns void
language sql security invoker set search_path = '' as $$ select privado.guardar_empleado(p_correo, p_nombre, p_rol, p_activo, p_nuevo) $$;
revoke all on function public.equipo_trabajo(), public.guardar_empleado(text,text,text,boolean,boolean) from public, anon;
grant execute on function public.equipo_trabajo(), public.guardar_empleado(text,text,text,boolean,boolean) to authenticated;

-- Órdenes: técnico, prioridad, fechas, horómetro y diagnóstico
alter table public.ordenes
  add column tecnico_id uuid references auth.users(id) on delete set null,
  add column prioridad text not null default 'normal' check (prioridad in ('normal','urgente','emergencia')),
  add column prometida date,
  add column vence date,
  add column horometro numeric(9,1) check (horometro >= 0),
  add column diagnostico text check (char_length(diagnostico) <= 1500),
  add column solucion text check (char_length(solucion) <= 1500);
create index ordenes_tecnico on public.ordenes (tecnico_id);
grant insert (prioridad, prometida, horometro) on public.ordenes to authenticated;
grant update (tecnico_id, prioridad, prometida, vence, horometro, diagnostico, solucion) on public.ordenes to authenticated;

-- El técnico ve y avanza solo las órdenes que le asignaron
alter policy ordenes_ver on public.ordenes using ((select privado.es_equipo()) or (tecnico_id = (select auth.uid()) and (select privado.rol()) = 'tecnico'));
alter policy ordenes_cambiar on public.ordenes
  using ((select privado.es_equipo()) or (tecnico_id = (select auth.uid()) and (select privado.rol()) = 'tecnico'))
  with check ((select privado.es_equipo()) or (tecnico_id = (select auth.uid()) and (select privado.rol()) = 'tecnico'));
-- Las fotos siguen a la orden: quien puede ver la orden puede ver y agregar sus fotos
alter policy equipos_ver on storage.objects using (bucket_id = 'equipos' and exists (select 1 from public.ordenes o where o.id::text = (storage.foldername(name))[1]));
alter policy equipos_subir on storage.objects with check (bucket_id = 'equipos' and exists (select 1 from public.ordenes o where o.id::text = (storage.foldername(name))[1]));

-- Pagos y abonos. No se borran: solo administración puede anularlos
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes(id) on delete restrict,
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  valor numeric(12,0) not null check (valor > 0),
  medio text not null check (medio in ('efectivo','transferencia','nequi','tarjeta','otro')),
  nota text check (char_length(nota) <= 200),
  anulado_en timestamptz
);
create index pagos_orden on public.pagos (orden_id);
create index pagos_creado_por on public.pagos (creado_por);

create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  orden_id uuid not null references public.ordenes(id) on delete restrict,
  creada_en timestamptz not null default now(),
  creada_por uuid default auth.uid() references auth.users(id) on delete set null,
  items jsonb not null,
  iva smallint not null default 0 check (iva in (0,19)),
  total numeric(12,0) not null check (total > 0),
  dias smallint not null default 15 check (dias between 1 and 90),
  nota text check (char_length(nota) <= 500),
  estado text not null default 'enviada' check (estado in ('enviada','aceptada','rechazada'))
);
create index cotizaciones_orden on public.cotizaciones (orden_id);
create index cotizaciones_creada_por on public.cotizaciones (creada_por);

create function privado.pagado(p_orden uuid) returns numeric
language sql stable security definer set search_path = '' as $$ select coalesce(sum(valor), 0) from public.pagos where orden_id = p_orden and anulado_en is null $$;
revoke all on function privado.pagado(uuid) from public;

create or replace function privado.cambio_orden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if privado.rol() = 'tecnico' then
    if (new.valor, new.tecnico_id, new.prioridad, new.prometida, new.vence, new.ubicacion) is distinct from (old.valor, old.tecnico_id, old.prioridad, old.prometida, old.vence, old.ubicacion)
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
revoke all on function privado.cambio_orden() from public;

create function privado.pago() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if tg_op = 'UPDATE' then
    if old.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
    new.anulado_en := now();
    return new;
  end if;
  select valor, estado into o from public.ordenes where id = new.orden_id for update;
  if o.estado = 'anulado' then raise exception 'orden_anulada' using errcode = 'P0001'; end if;
  if o.valor is not null and privado.pagado(new.orden_id) + new.valor > o.valor then raise exception 'pago_mayor' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function privado.pago() from public;
create trigger pagos_control before insert or update on public.pagos for each row execute function privado.pago();

-- El total siempre lo calcula la base. Al aceptar, el total pasa a ser el valor de la orden
create function privado.cotizacion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i jsonb; suma numeric := 0;
begin
  if tg_op = 'UPDATE' then
    if new.estado = 'aceptada' and old.estado <> 'aceptada' then
      update public.cotizaciones set estado = 'rechazada' where orden_id = new.orden_id and id <> new.id and estado = 'aceptada';
      update public.ordenes set valor = new.total where id = new.orden_id;
    end if;
    return new;
  end if;
  if jsonb_typeof(new.items) is distinct from 'array' or jsonb_array_length(new.items) not between 1 and 30 then raise exception 'items' using errcode = '23514'; end if;
  for i in select * from jsonb_array_elements(new.items) loop
    if jsonb_typeof(i) <> 'object' or jsonb_typeof(i->'d') is distinct from 'string' or char_length(trim(i->>'d')) not between 1 and 160
       or jsonb_typeof(i->'c') is distinct from 'number' or jsonb_typeof(i->'v') is distinct from 'number'
       or (i->>'c')::numeric not between 0.01 and 9999 or (i->>'v')::numeric not between 0 and 999999999
       or (i - 'd' - 'c' - 'v') <> '{}'::jsonb then raise exception 'items' using errcode = '23514'; end if;
    suma := suma + round((i->>'c')::numeric * (i->>'v')::numeric);
  end loop;
  new.total := suma + round(suma * new.iva / 100);
  return new;
end $$;
revoke all on function privado.cotizacion() from public;
create trigger cotizaciones_control before insert or update on public.cotizaciones for each row execute function privado.cotizacion();

alter table public.pagos enable row level security;
alter table public.cotizaciones enable row level security;
revoke all on public.pagos, public.cotizaciones from anon, authenticated;
grant select, insert (orden_id, valor, medio, nota), update (anulado_en) on public.pagos to authenticated;
grant select, insert (orden_id, items, iva, dias, nota), update (estado) on public.cotizaciones to authenticated;
create policy pagos_ver on public.pagos for select to authenticated using ((select privado.es_equipo()));
create policy pagos_crear on public.pagos for insert to authenticated with check ((select privado.es_equipo()));
create policy pagos_anular on public.pagos for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy cotizaciones_ver on public.cotizaciones for select to authenticated using ((select privado.es_equipo()));
create policy cotizaciones_crear on public.cotizaciones for insert to authenticated with check ((select privado.es_equipo()));
create policy cotizaciones_cambiar on public.cotizaciones for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

-- Público: el cliente consulta su orden con el número y su teléfono. No devuelve nombres, teléfonos ni valores
create table privado.consultas (huella text not null, numero bigint not null, en timestamptz not null default now());
create index consultas_en on privado.consultas (en);
alter table privado.consultas enable row level security;
create function public.consultar_orden(p_numero bigint, p_telefono text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  tel text := right(regexp_replace(coalesce(left(p_telefono, 40), ''), '\D', '', 'g'), 10);
  r json;
begin
  delete from privado.consultas where en < now() - interval '1 day';
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 20
     or (select count(*) from privado.consultas where numero = p_numero and en > now() - interval '1 hour') >= 30 then
    raise exception 'demasiadas_consultas';
  end if;
  insert into privado.consultas (huella, numero) values (marca, coalesce(p_numero, 0));
  if char_length(tel) < 7 then return null; end if;
  select json_build_object('estado', o.estado, 'equipo', o.equipo, 'marca', o.marca, 'recibida', o.creada_en, 'prometida', o.prometida, 'entregada', o.entregada_en) into r
    from public.ordenes o where o.numero = p_numero and right(regexp_replace(o.telefono, '\D', '', 'g'), 10) = tel;
  return r;
end $$;
revoke all on function public.consultar_orden(bigint, text) from public;
grant execute on function public.consultar_orden(bigint, text) to anon, authenticated;
