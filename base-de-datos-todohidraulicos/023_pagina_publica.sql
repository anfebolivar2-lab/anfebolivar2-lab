-- Solicitudes desde la página, contenido que la empresa publica, ofertas por producto y verificación de documentos.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop function public.contenido_pagina(), public.enviar_solicitud(text,text,text,text,text,jsonb,boolean), public.verificar_documento(text);
--   vuelva a crear tienda (018) y ficha_clase (022). Las columnas nuevas de pqr y las clases pueden quedarse.

-- ---------- Libretas nuevas del panel: lo que se marca aquí sale en la página ----------
insert into privado.clases (tipo, quien, modulo, aviso) values
  ('personaweb', 'J', null, null), ('hitoweb', 'J', null, null), ('casoweb', 'J', null, null), ('marcaweb', 'J', null, null), ('aliadoweb', 'J', null, null),
  ('cursoweb', 'O', null, 3), ('constancia', 'O', null, null), ('ofertaweb', 'O', 'inventario', 2), ('enviozona', 'O', 'pedidos', null);
do $$
declare d text := pg_get_functiondef('privado.ficha_clase()'::regprocedure); n text;
begin
  n := replace(d, '''Horario especial'',''Noticia''', '''Horario especial'',''Noticia'',''Feria o evento''');
  if n = d then raise exception 'ficha_clase cambió: revise la migración'; end if;
  d := n;
  n := replace(d, 'if new.tipo = ''avisoweb''', 'if new.tipo = ''ofertaweb'' and new.estado = ''activa'' and (jsonb_typeof(new.datos->''porcentaje'') = ''number'' and (new.datos->>''porcentaje'')::numeric between 0.5 and 90 and new.hasta is not null) is not true then raise exception ''ofertaweb'' using errcode = ''23514''; end if;
  if new.tipo = ''avisoweb''');
  if n = d then raise exception 'ficha_clase cambió: revise la migración'; end if;
  execute n;
end $$;

-- ---------- Solicitudes ----------
alter table public.pqr drop constraint pqr_clase_check;
alter table public.pqr add constraint pqr_clase_check check (clase in ('peticion','queja','reclamo','sugerencia','trabajo','llamada','pregunta','proveedor','convenio','volumen','capacitacion','maquina','reserva')),
  add column datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and char_length(datos::text) <= 1500),
  add column publicado boolean not null default false,
  add constraint pqr_publica check (not publicado or clase = 'maquina' or (clase = 'pregunta' and estado = 'cerrada' and respuesta is not null));
grant update (publicado, datos) on public.pqr to authenticated;

create function public.enviar_solicitud(p_clase text, p_nombre text, p_telefono text, p_correo text, p_mensaje text, p_datos jsonb, p_autorizo boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  n bigint; c public.fichas; quiere integer;
begin
  if p_autorizo is not true then raise exception 'falta_autorizacion'; end if;
  if p_clase is null or p_clase not in ('llamada','pregunta','proveedor','convenio','volumen','capacitacion','maquina','reserva') then raise exception 'datos_invalidos'; end if;
  delete from privado.intentos where en < now() - interval '1 day';
  if (select count(*) from privado.intentos where huella = marca and en > now() - interval '1 hour') >= 5
     or (select count(*) from privado.intentos where en > now() - interval '1 hour') >= 40 then raise exception 'demasiadas_solicitudes'; end if;
  if p_clase = 'capacitacion' then
    -- Se aparta el curso mientras se cuenta: dos personas no pueden quedarse con el último cupo
    select * into c from public.fichas where id::text = p_datos->>'curso' and tipo = 'cursoweb' and estado = 'activa' and hasta >= (now() at time zone 'America/Bogota')::date for update;
    if not found then raise exception 'curso_cerrado'; end if;
    if coalesce(p_datos->>'cuantos', '') !~ '^[1-9]\d?$' then raise exception 'datos_invalidos'; end if;
    quiere := (p_datos->>'cuantos')::integer;
    if c.datos->>'cupos' ~ '^\d{1,4}$' and quiere + (select coalesce(sum((q.datos->>'cuantos')::integer), 0) from public.pqr q where q.clase = 'capacitacion' and q.datos->>'curso' = c.id::text) > (c.datos->>'cupos')::integer then raise exception 'sin_cupos'; end if;
  end if;
  begin
    insert into public.pqr (clase, nombre, telefono, correo, mensaje, datos)
      values (p_clase, trim(p_nombre), trim(p_telefono), nullif(trim(p_correo), ''), trim(p_mensaje), coalesce(p_datos, '{}')) returning numero into n;
  exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
  insert into privado.intentos (huella) values (marca);
  insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  return n;
end $$;

-- ---------- Lo que la empresa publica. No sale ningún teléfono ni dato de clientes ----------
create function public.contenido_pagina() returns json
language sql stable security definer set search_path = '' as $$
  with h as (select (now() at time zone 'America/Bogota')::date as d),
  f as (select x.* from public.fichas x where x.estado = 'activa' and x.tipo in ('personaweb','hitoweb','casoweb','marcaweb','aliadoweb','cursoweb','enviozona'))
  select json_build_object(
    'equipo', coalesce((select json_agg(json_build_object('nombre', titulo, 'cargo', datos->>'cargo', 'foto', datos->>'foto') order by creado_en) from (select * from f where tipo = 'personaweb' order by creado_en limit 40) x), '[]'),
    'historia', coalesce((select json_agg(json_build_object('ano', datos->>'ano', 'titulo', titulo, 'texto', datos->>'texto') order by datos->>'ano', creado_en) from (select * from f where tipo = 'hitoweb' order by creado_en limit 40) x), '[]'),
    'casos', coalesce((select json_agg(json_build_object('titulo', titulo, 'problema', datos->>'problema', 'solucion', datos->>'solucion', 'resultado', datos->>'resultado') order by creado_en desc) from (select * from f where tipo = 'casoweb' order by creado_en desc limit 20) x), '[]'),
    'marcas', coalesce((select json_agg(json_build_object('nombre', titulo, 'texto', datos->>'texto') order by titulo) from (select * from f where tipo = 'marcaweb' order by titulo limit 60) x), '[]'),
    'aliados', coalesce((select json_agg(json_build_object('nombre', titulo, 'que', datos->>'que', 'ciudad', datos->>'ciudad') order by titulo) from (select * from f where tipo = 'aliadoweb' order by titulo limit 40) x), '[]'),
    'cursos', coalesce((select json_agg(json_build_object('id', id, 'titulo', titulo, 'fecha', hasta, 'hora', datos->>'hora', 'lugar', datos->>'lugar', 'texto', datos->>'texto',
        'quedan', case when datos->>'cupos' ~ '^\d{1,4}$' then greatest(0, (datos->>'cupos')::integer - (select coalesce(sum((q.datos->>'cuantos')::integer), 0) from public.pqr q where q.clase = 'capacitacion' and q.datos->>'curso' = x.id::text)) end) order by hasta)
      from (select * from f, h where tipo = 'cursoweb' and hasta >= h.d order by hasta limit 20) x), '[]'),
    'envios', coalesce((select json_agg(json_build_object('ciudad', titulo, 'valor', datos->'valor', 'minimo', datos->'minimo', 'demora', datos->>'demora') order by titulo) from (select * from f where tipo = 'enviozona' order by titulo limit 80) x), '[]'),
    'preguntas', coalesce((select json_agg(json_build_object('pregunta', mensaje, 'respuesta', respuesta) order by cerrada_en desc) from (select * from public.pqr where clase = 'pregunta' and publicado and estado = 'cerrada' order by cerrada_en desc limit 40) x), '[]'),
    'maquinas', coalesce((select json_agg(json_build_object('numero', numero, 'trato', datos->>'trato', 'equipo', datos->>'equipo', 'marca', datos->>'marca', 'ano', datos->>'ano', 'municipio', datos->>'municipio', 'precio', datos->>'precio', 'texto', datos->>'texto', 'desde', creada_en) order by numero desc)
      from (select * from public.pqr where clase = 'maquina' and publicado and estado <> 'cerrada' and creada_en > now() - interval '90 days' order by numero desc limit 60) x), '[]'),
    'reparados', (select count(*) from public.ordenes where estado = 'entregado')) $$;

-- ---------- Ofertas de un solo producto en la tienda ----------
drop function public.tienda();
create function public.tienda() returns table (nombre text, marca text, codigo text, tipo text, unidad text, precio numeric, antes numeric, hay boolean, foto text, oferta date)
language sql stable security definer set search_path = '' as $$
  with h as (select (now() at time zone 'America/Bogota')::date as d)
  select p.nombre, p.marca, p.codigo, p.tipo, p.unidad, case when g.x is null then v.precio else greatest(1, round(v.precio * (1 - g.x / 100))) end, case when g.x is not null then v.precio end, p.existencia > 0, p.foto,
    case when o.x is not null then o.hasta end
  from h cross join public.productos p left join public.productos_precios v on v.producto_id = p.id
    left join lateral (select max(q.porcentaje) x from public.descuentos q where q.activo and (q.clase is null or q.clase = p.tipo) and q.desde <= h.d and (q.hasta is null or q.hasta >= h.d)) d on true
    left join lateral (select (f.datos->>'porcentaje')::numeric x, f.hasta from public.fichas f where f.tipo = 'ofertaweb' and f.estado = 'activa' and f.hasta >= h.d and f.titulo = left(concat_ws(' · ', p.nombre, p.marca, p.codigo), 120) order by 1 desc limit 1) o on true
    cross join lateral (select greatest(d.x, o.x) x) g
  where p.publicado and p.activo order by p.nombre limit 1000 $$;

-- ---------- Verificar un documento: el código sale impreso en el PDF ----------
create function public.verificar_documento(p_codigo text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  c text := upper(regexp_replace(coalesce(p_codigo, ''), '[^0-9A-Za-z]', '', 'g')); k text; r json;
begin
  if c !~ '^[ROCVK][0-9A-F]{10}$' then return null; end if;
  delete from privado.consultas where en < now() - interval '1 day';
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 20 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, -2000000000001);
  k := lower(substr(c, 2));
  if left(c, 1) = 'R' then select json_build_object('clase', 'Recibo de pago', 'numero', o.numero, 'fecha', g.creado_en, 'valor', g.valor, 'vale', g.anulado_en is null) into r from public.pagos g join public.ordenes o on o.id = g.orden_id where left(replace(g.id::text, '-', ''), 10) = k;
  elsif left(c, 1) = 'O' then select json_build_object('clase', 'Orden de trabajo', 'numero', o.numero, 'fecha', o.creada_en, 'equipo', o.equipo, 'vale', o.estado <> 'anulado') into r from public.ordenes o where left(replace(o.id::text, '-', ''), 10) = k;
  elsif left(c, 1) = 'C' then select json_build_object('clase', 'Cotización', 'numero', z.numero, 'fecha', z.creada_en, 'valor', z.total, 'vale', z.estado in ('enviada', 'aceptada')) into r from public.cotizaciones z where left(replace(z.id::text, '-', ''), 10) = k;
  elsif left(c, 1) = 'V' then select json_build_object('clase', 'Comprobante de venta', 'fecha', min(m.creado_en), 'valor', sum(m.valor), 'vale', bool_and(m.anulado_en is null)) into r from public.movimientos m where m.tipo = 'venta' and left(replace(coalesce(m.grupo, m.id)::text, '-', ''), 10) = k having count(*) > 0;
  else select json_build_object('clase', 'Constancia de capacitación', 'nombre', f.titulo, 'curso', f.datos->>'curso', 'horas', f.datos->>'horas', 'fecha', f.fecha, 'vale', f.estado = 'activa') into r from public.fichas f where f.tipo = 'constancia' and left(replace(f.id::text, '-', ''), 10) = k;
  end if;
  return r;
end $$;
revoke all on function public.tienda(), public.contenido_pagina(), public.enviar_solicitud(text,text,text,text,text,jsonb,boolean), public.verificar_documento(text) from public;
grant execute on function public.tienda(), public.contenido_pagina(), public.enviar_solicitud(text,text,text,text,text,jsonb,boolean), public.verificar_documento(text) to anon, authenticated;
