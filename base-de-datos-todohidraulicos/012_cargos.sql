-- Cargos del taller y permisos que administración elige para cada persona.
-- cargo (columna rol): cómo se llama el puesto. nivel: hasta dónde llega (toda la empresa, oficina o solo lo asignado); vacío = el del cargo.
-- permisos: módulos que puede usar; vacío = todos los de su nivel. Las reglas de abajo los exigen en cada tabla, no solo en la pantalla.
-- Solo el cargo 'administrador' crea o cambia perfiles y contraseñas.
-- Para deshacer: quite las reglas *_permiso, pase los cargos nuevos a 'administrador', 'recepcion' o 'tecnico', vuelva a crear privado.rol(),
-- es_admin y respaldos como en 009 y 010, mi_rol() como en 002, equipo y guardar_empleado como en 005, guardar_producto como en 007 y
-- tomar_avisos como en 011, y deje la regla del cargo con los tres valores de antes. Las columnas nuevas pueden quedarse.
create function privado.nivel(cargo text) returns text
language sql immutable set search_path = '' as $$
  select case
    when cargo in ('administrador','gerente') then 'administrador'
    when cargo in ('recepcion','secretaria','auxiliar_administrativo','jefe_taller','supervisor','contador','auxiliar_contable','talento_humano','compras','almacenista','vendedor') then 'recepcion'
    when cargo in ('tecnico','tecnico_hidraulico','mecanico_diesel','electricista','soldador','tornero','pintor','ayudante','aprendiz','operador','conductor','mensajero','sst','servicios_generales','vigilante') then 'tecnico'
  end $$;
revoke all on function privado.nivel(text) from public;

alter table privado.administradores drop constraint administradores_rol_check,
  add constraint administradores_rol_check check (privado.nivel(rol) is not null),
  add column nivel text check (nivel in ('administrador','recepcion','tecnico')),
  add column permisos text[] check (permisos <@ array['visitas','equipos','clientes','dinero','inventario','pedidos','gastos','cifras']),
  add constraint administrador_completo check (rol <> 'administrador' or (nivel is null and permisos is null));

-- La persona que tiene la sesión abierta, si su perfil está activo y pasó la verificación en dos pasos
create function privado.yo() returns privado.administradores
language sql stable security definer set search_path = '' as $$
  select a from auth.users u
  join privado.administradores a on a.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null and a.activo
    and (coalesce((select auth.jwt())->>'aal', 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'));
$$;
create function privado.cargo() returns text
language sql stable security definer set search_path = '' as $$ select y.rol from privado.yo() y $$;
create or replace function privado.rol() returns text
language sql stable security definer set search_path = '' as $$ select coalesce(y.nivel, privado.nivel(y.rol)) from privado.yo() y $$;
create function privado.puede(modulo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select y.rol is not null and (y.permisos is null or modulo = any (y.permisos)) from privado.yo() y), false) $$;
revoke all on function privado.yo(), privado.cargo(), privado.puede(text) from public;
grant execute on function privado.cargo(), privado.puede(text) to authenticated;

-- Las funciones «empleados» y «asistente» reciben el cargo real: solo 'administrador' puede poner contraseñas
create or replace function public.mi_rol() returns text
language sql stable security invoker set search_path = '' as $$ select privado.cargo() $$;
create function privado.acceso() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('cargo', y.rol, 'nivel', coalesce(y.nivel, privado.nivel(y.rol)), 'permisos', y.permisos) from privado.yo() y where y.rol is not null $$;
create function public.mi_acceso() returns json
language sql stable security invoker set search_path = '' as $$ select privado.acceso() $$;
revoke all on function privado.acceso(), public.mi_acceso() from public, anon;
grant execute on function privado.acceso(), public.mi_acceso() to authenticated;

-- Equipo: ahora con nivel y permisos
drop function public.equipo_trabajo();
drop function privado.equipo();
create function privado.equipo() returns table (id uuid, correo text, nombre text, rol text, activo boolean, nivel text, permisos text[])
language sql stable security definer set search_path = '' as $$
  select u.id, a.correo, a.nombre, a.rol, a.activo, a.nivel, a.permisos
    from privado.administradores a left join auth.users u on lower(u.email) = a.correo
   where privado.es_equipo() order by a.activo desc, coalesce(a.nombre, a.correo);
$$;
create function public.equipo_trabajo() returns table (id uuid, correo text, nombre text, rol text, activo boolean, nivel text, permisos text[])
language sql stable security invoker set search_path = '' as $$ select * from privado.equipo() $$;

drop function public.guardar_empleado(text,text,text,boolean,boolean);
drop function privado.guardar_empleado(text,text,text,boolean,boolean);
create function privado.guardar_empleado(p_correo text, p_nombre text, p_rol text, p_activo boolean, p_nuevo boolean, p_nivel text, p_permisos text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(trim(p_correo));
begin
  if privado.cargo() is distinct from 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if c is null or c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(c) > 120 then raise exception 'correo_invalido' using errcode = '23514'; end if;
  if p_nuevo then
    insert into privado.administradores (correo, nombre, rol, nivel, permisos) values (c, trim(p_nombre), p_rol, p_nivel, p_permisos);
  else
    if c = (select lower(u.email) from auth.users u where u.id = auth.uid()) and (p_rol <> 'administrador' or not p_activo) then
      raise exception 'usted_mismo' using errcode = 'P0001';
    end if;
    update privado.administradores set nombre = trim(p_nombre), rol = p_rol, activo = p_activo, nivel = p_nivel, permisos = p_permisos where correo = c;
    if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  end if;
end $$;
create function public.guardar_empleado(p_correo text, p_nombre text, p_rol text, p_activo boolean default true, p_nuevo boolean default false, p_nivel text default null, p_permisos text[] default null) returns void
language sql security invoker set search_path = '' as $$ select privado.guardar_empleado(p_correo, p_nombre, p_rol, p_activo, p_nuevo, p_nivel, p_permisos) $$;
revoke all on function privado.equipo(), privado.guardar_empleado(text,text,text,boolean,boolean,text,text[]) from public;
revoke all on function public.equipo_trabajo(), public.guardar_empleado(text,text,text,boolean,boolean,text,text[]) from public, anon;
grant execute on function privado.equipo(), privado.guardar_empleado(text,text,text,boolean,boolean,text,text[]),
  public.equipo_trabajo(), public.guardar_empleado(text,text,text,boolean,boolean,text,text[]) to authenticated;

-- Reglas que se suman (restrictive) a las que ya había: además del nivel, hace falta el permiso del módulo
do $$
declare x text[];
begin
  foreach x slice 1 in array array[['visitas','visitas'],['bloqueos','visitas'],['ordenes','equipos'],['portales','clientes'],['calificaciones','clientes'],
    ['pagos','dinero'],['cotizaciones','dinero'],['cuentas_pago','dinero'],['productos','inventario'],['productos_precios','inventario'],['movimientos','inventario'],
    ['descuentos','inventario'],['pedidos','pedidos'],['gastos','gastos'],['recorridos','gastos'],['cambios','cifras']] loop
    execute format('create policy %I on public.%I as restrictive for all to authenticated using ((select privado.puede(%L))) with check ((select privado.puede(%L)))', x[1] || '_permiso', x[1], x[2], x[2]);
  end loop;
end $$;
create policy actas_permiso on public.actas as restrictive for all to authenticated
  using (case when orden_id is not null then (select privado.puede('equipos')) else (select privado.puede('visitas')) end)
  with check (case when orden_id is not null then (select privado.puede('equipos')) else (select privado.puede('visitas')) end);
create policy fichas_permiso on public.fichas as restrictive for all to authenticated
  using (case when tipo in ('proveedor','compra','herramienta','compatible') then (select privado.puede('inventario')) when tipo in ('preventivo','contrato','espera') then (select privado.puede('equipos'))
    when tipo = 'caja' then (select privado.puede('gastos')) when tipo = 'meta' then (select privado.puede('cifras')) else true end)
  with check (case when tipo in ('proveedor','compra','herramienta','compatible') then (select privado.puede('inventario')) when tipo in ('preventivo','contrato','espera') then (select privado.puede('equipos'))
    when tipo = 'caja' then (select privado.puede('gastos')) when tipo = 'meta' then (select privado.puede('cifras')) else true end);

-- Estas funciones no pasan por las reglas de las tablas, así que revisan el permiso ellas mismas
create function privado.exigir(modulo text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.puede(modulo) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return true;
end $$;
revoke all on function privado.exigir(text) from public;
grant execute on function privado.exigir(text) to authenticated;
create or replace function public.guardar_producto(p jsonb) returns uuid
language sql security invoker set search_path = '' as $$ select privado.guardar_producto(p) where privado.exigir('inventario') $$;
-- Un respaldo trae todo: solo para quien no tiene ningún permiso quitado
create function privado.todo() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select y.permisos is null and privado.es_admin() from privado.yo() y), false) $$;
revoke all on function privado.todo() from public;
create or replace function public.respaldo(p_id bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select r.datos from privado.respaldos r where r.id = p_id and privado.todo() $$;
create or replace function public.respaldos() returns table (id bigint, en timestamptz, bytes bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.en, pg_column_size(r.datos)::bigint from privado.respaldos r where privado.todo() order by r.id desc $$;

create or replace function public.tomar_avisos() returns json
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  with b as (delete from privado.por_avisar returning en, clase)
    select b.clase into c from b where b.en > now() - interval '1 hour' order by array_position(array['visita','pendientes','informe','actualizacion'], b.clase) limit 1;
  if c is null then return null; end if;
  insert into privado.ultimo_aviso (clase) values (c) on conflict (uno) do update set clase = excluded.clase;
  return (select coalesce(json_agg(s.destino), '[]') from public.suscripciones s join auth.users u on u.id = s.persona_id
    join privado.administradores a on a.correo = lower(u.email) and a.activo
      and (c = 'actualizacion' or coalesce(a.nivel, privado.nivel(a.rol)) = 'administrador' or (coalesce(a.nivel, privado.nivel(a.rol)) = 'recepcion' and c <> 'informe'))
      and (a.permisos is null or c not in ('visita','informe') or case c when 'visita' then 'visitas' else 'cifras' end = any (a.permisos)));
end $$;
