-- Tienda en la página, garantía y quién recoge en la cuenta del cliente, y quejas con número.
-- Solo agrega. Ningún producto sale en la página hasta que alguien lo marque.
-- Para deshacer: drop function public.tienda(), public.publicar_productos(uuid[],boolean), public.autorizar_recoge(uuid,bigint,text), public.enviar_pqr(text,text,text,text,text,text,boolean), public.consultar_pqr(bigint,text), privado.publicar_productos(uuid[],boolean);
--   vuelva a crear mi_cuenta (009) y respaldar (010); drop table public.pqr; alter table public.productos drop column publicado; alter table public.ordenes drop column recoge;

-- ---------- Tienda ----------
alter table public.productos add column publicado boolean not null default false;
create function privado.publicar_productos(p_ids uuid[], p_si boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_equipo() or not privado.puede('inventario') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.productos set publicado = coalesce(p_si, false) where id = any(p_ids);
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
end $$;
create function public.publicar_productos(p_ids uuid[], p_si boolean) returns void
language sql security invoker set search_path = '' as $$ select privado.publicar_productos(p_ids, p_si) $$;
revoke all on function privado.publicar_productos(uuid[], boolean), public.publicar_productos(uuid[], boolean) from public, anon;
grant execute on function privado.publicar_productos(uuid[], boolean), public.publicar_productos(uuid[], boolean) to authenticated;
-- No dice cuántos hay ni el costo: solo si hay o no
create function public.tienda() returns table (nombre text, marca text, codigo text, tipo text, unidad text, precio numeric, antes numeric, hay boolean)
language sql stable security definer set search_path = '' as $$
  select p.nombre, p.marca, p.codigo, p.tipo, p.unidad, case when d.x is null then v.precio else greatest(1, round(v.precio * (1 - d.x / 100))) end, case when d.x is not null then v.precio end, p.existencia > 0
  from public.productos p left join public.productos_precios v on v.producto_id = p.id
    left join lateral (select max(q.porcentaje) x from public.descuentos q where q.activo and (q.clase is null or q.clase = p.tipo) and q.desde <= (now() at time zone 'America/Bogota')::date and (q.hasta is null or q.hasta >= (now() at time zone 'America/Bogota')::date)) d on true
  where p.publicado and p.activo order by p.nombre limit 1000 $$;
revoke all on function public.tienda() from public;
grant execute on function public.tienda() to anon, authenticated;

-- ---------- Cuenta del cliente ----------
alter table public.ordenes add column recoge text check (char_length(recoge) between 2 and 120);
create or replace function public.mi_cuenta(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nombre', (select o.nombre from public.ordenes o where privado.tel(o.telefono) = p.telefono order by o.creada_en desc limit 1),
    'equipos', coalesce((select json_agg(json_build_object('orden', o.numero, 'equipo', o.equipo, 'marca', o.marca, 'modelo', o.modelo, 'serie', o.serie, 'estado', o.estado, 'recibida', o.creada_en, 'prometida', o.prometida,
        'entregada', o.entregada_en, 'falla', o.falla, 'solucion', o.solucion, 'recoge', o.recoge, 'valor', o.valor, 'pagado', (select coalesce(sum(g.valor), 0) from public.pagos g where g.orden_id = o.id and g.anulado_en is null),
        'garantia', (select json_build_object('hasta', ((coalesce(o.entregada_en, a.creado_en) at time zone 'America/Bogota')::date + make_interval(months => (a.datos->>'meses')::int))::date, 'cubre', a.datos->>'cubre')
          from public.actas a where a.orden_id = o.id and a.tipo = 'garantia' and a.anulado_en is null and o.estado = 'entregado' and a.datos->>'meses' ~ '^\d{1,2}$' order by a.creado_en desc limit 1),
        'cotizacion', (select c.enlace from public.cotizaciones c where c.orden_id = o.id and c.estado = 'enviada' order by c.numero desc limit 1)) order by o.creada_en desc)
      from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado'), '[]'),
    'visitas', coalesce((select json_agg(json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'hora', v.hora, 'equipo', v.equipo, 'estado', v.estado) order by v.fecha)
      from public.visitas v where privado.tel(v.telefono) = p.telefono and v.estado in ('solicitada','confirmada') and v.fecha >= (now() at time zone 'America/Bogota')::date), '[]'),
    'mantenimientos', coalesce((select json_agg(json_build_object('maquina', f.titulo, 'fecha', f.fecha) order by f.fecha)
      from public.fichas f where f.tipo = 'preventivo' and f.estado = 'activa' and privado.tel(f.datos->>'telefono') = p.telefono), '[]'))
  from public.portales p where p.id = p_enlace and p.activo $$;
create function public.autorizar_recoge(p_enlace uuid, p_orden bigint, p_nombre text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_nombre, ''))) not between 2 and 120 then raise exception 'datos_invalidos'; end if;
  update public.ordenes o set recoge = trim(p_nombre) from public.portales p
    where p.id = p_enlace and p.activo and privado.tel(o.telefono) = p.telefono and o.numero = p_orden and o.estado not in ('entregado','anulado');
  if not found then raise exception 'orden_cerrada'; end if;
  return public.mi_cuenta(p_enlace);
end $$;
revoke all on function public.autorizar_recoge(uuid, bigint, text) from public;
grant execute on function public.autorizar_recoge(uuid, bigint, text) to anon, authenticated;

-- ---------- Quejas, reclamos, sugerencias y hojas de vida ----------
create table public.pqr (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  clase text not null check (clase in ('peticion','queja','reclamo','sugerencia','trabajo')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  telefono text not null check (telefono ~ '^\+?[\d ()-]{7,20}$'),
  correo text check (char_length(correo) <= 120 and correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  orden text check (char_length(orden) <= 30),
  mensaje text not null check (char_length(mensaje) between 10 and 2000),
  autorizo_datos_en timestamptz not null default now(),
  estado text not null default 'nueva' check (estado in ('nueva','proceso','cerrada')),
  respuesta text check (char_length(respuesta) <= 2000),
  creada_en timestamptz not null default now(),
  cerrada_en timestamptz,
  check (estado <> 'cerrada' or respuesta is not null)
);
alter table public.pqr enable row level security;
revoke all on public.pqr from anon, authenticated;
grant select, update (estado, respuesta) on public.pqr to authenticated;
create policy pqr_ver on public.pqr for select to authenticated using ((select privado.es_equipo()));
create policy pqr_cambiar on public.pqr for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
create policy pqr_permiso on public.pqr as restrictive for all to authenticated using ((select privado.puede('clientes'))) with check ((select privado.puede('clientes')));
create function privado.pqr_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.cerrada_en := case when new.estado = 'cerrada' then coalesce(old.cerrada_en, now()) end;
  return new;
end $$;
revoke all on function privado.pqr_cambio() from public;
create trigger pqr_control before update on public.pqr for each row execute function privado.pqr_cambio();
create trigger pqr_auditar after update on public.pqr for each row execute function privado.auditar();
create function public.enviar_pqr(p_clase text, p_nombre text, p_telefono text, p_correo text, p_orden text, p_mensaje text, p_autorizo boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  n bigint;
begin
  if p_autorizo is not true then raise exception 'falta_autorizacion'; end if;
  delete from privado.intentos where en < now() - interval '1 day';
  if (select count(*) from privado.intentos where huella = marca and en > now() - interval '1 hour') >= 5
     or (select count(*) from privado.intentos where en > now() - interval '1 hour') >= 40 then raise exception 'demasiadas_solicitudes'; end if;
  begin
    insert into public.pqr (clase, nombre, telefono, correo, orden, mensaje)
      values (p_clase, trim(p_nombre), trim(p_telefono), nullif(trim(p_correo), ''), nullif(trim(p_orden), ''), trim(p_mensaje)) returning numero into n;
  exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
  insert into privado.intentos (huella) values (marca);
  insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  return n;
end $$;
create function public.consultar_pqr(p_numero bigint, p_telefono text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  n bigint := -1000000000000 - abs(coalesce(p_numero, 0) % 1000000000);
begin
  delete from privado.consultas where en < now() - interval '1 day';
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 20
     or (select count(*) from privado.consultas where numero = n and en > now() - interval '1 hour') >= 30 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, n);
  return (select json_build_object('numero', q.numero, 'clase', q.clase, 'estado', q.estado, 'respuesta', q.respuesta, 'creada', q.creada_en) from public.pqr q where q.numero = p_numero and privado.tel(q.telefono) = privado.tel(p_telefono));
end $$;
revoke all on function public.enviar_pqr(text,text,text,text,text,text,boolean), public.consultar_pqr(bigint, text) from public;
grant execute on function public.enviar_pqr(text,text,text,text,text,text,boolean), public.consultar_pqr(bigint, text) to anon, authenticated;

-- La copia de cada noche también guarda las quejas
create or replace function privado.respaldar() returns void
language plpgsql security definer set search_path = '' as $$
declare t text; l jsonb; d jsonb := '{}';
begin
  foreach t in array array['public.visitas','public.bloqueos','public.ordenes','public.pagos','public.cotizaciones','public.productos','public.productos_precios','public.movimientos','public.pedidos','public.descuentos','public.gastos','public.recorridos','public.cuentas_pago','public.actas','public.fichas','public.calificaciones','public.cambios','public.portales','public.antes_despues','public.pqr','privado.administradores'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %s x', t) into l;
    d := d || jsonb_build_object(split_part(t, '.', 2), l);
  end loop;
  insert into privado.respaldos (datos) values (d);
  delete from privado.respaldos where id not in (select id from privado.respaldos order by id desc limit 15);
end $$;
