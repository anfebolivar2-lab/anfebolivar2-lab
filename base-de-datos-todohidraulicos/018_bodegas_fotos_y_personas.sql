-- Varias bodegas, fotos de productos en la tienda y varias personas por empresa cliente.
-- Solo agrega. Lo que hay hoy queda en la bodega «Principal», que es todo lo que no esté en otra.
-- Para deshacer: drop table public.traslados, public.existencias_bodega, public.bodegas; drop trigger productos_bodega on public.productos;
--   drop function privado.trasladar(), privado.cuidar_bodega(), privado.cuidar_existencia(), privado.apagar_personas() cascade, public.foto_producto(uuid,text), privado.foto_producto(uuid,text), public.tienda();
--   vuelva a crear tienda, mi_cuenta y respaldar (016); alter table public.productos drop column foto; apague los enlaces con nombre antes de quitar portales.nombre y ve_dinero.

-- ---------- Bodegas ----------
create table public.bodegas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(trim(nombre)) between 2 and 60 and lower(trim(nombre)) <> 'principal'),
  activa boolean not null default true,
  creada_en timestamptz not null default now()
);
create unique index bodegas_nombre on public.bodegas (lower(trim(nombre)));
create table public.existencias_bodega (
  bodega_id uuid not null references public.bodegas(id) on delete restrict,
  producto_id uuid not null references public.productos(id) on delete restrict,
  cantidad numeric(10,2) not null check (cantidad >= 0),
  primary key (bodega_id, producto_id)
);
create index existencias_bodega_producto on public.existencias_bodega (producto_id);
-- Sin bodega quiere decir la principal
create table public.traslados (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete restrict,
  de uuid references public.bodegas(id) on delete restrict,
  a uuid references public.bodegas(id) on delete restrict,
  cantidad numeric(10,2) not null check (cantidad > 0),
  nota text check (char_length(nota) <= 200),
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  check (de is distinct from a)
);
create index traslados_producto on public.traslados (producto_id);
create index traslados_de on public.traslados (de);
create index traslados_a on public.traslados (a);
create index traslados_creado_por on public.traslados (creado_por);

create function privado.trasladar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare hay numeric;
begin
  -- Bloquea el producto: dos traslados o una venta al mismo tiempo no pueden usar la misma cantidad
  select existencia into hay from public.productos where id = new.producto_id for update;
  if new.a is not null and not exists (select 1 from public.bodegas where id = new.a and activa for share) then raise exception 'bodega_cerrada' using errcode = 'P0001'; end if;
  if new.de is null then
    hay := hay - (select coalesce(sum(cantidad), 0) from public.existencias_bodega where producto_id = new.producto_id);
  else
    select cantidad into hay from public.existencias_bodega where bodega_id = new.de and producto_id = new.producto_id;
  end if;
  if new.cantidad > coalesce(hay, 0) then raise exception 'sin_existencia' using errcode = 'P0001'; end if;
  if new.de is not null then update public.existencias_bodega set cantidad = cantidad - new.cantidad where bodega_id = new.de and producto_id = new.producto_id; end if;
  if new.a is not null then
    insert into public.existencias_bodega values (new.a, new.producto_id, new.cantidad)
      on conflict (bodega_id, producto_id) do update set cantidad = existencias_bodega.cantidad + excluded.cantidad;
  end if;
  return new;
end $$;
create trigger traslados_control before insert on public.traslados for each row execute function privado.trasladar();

-- Las ventas y salidas se hacen desde la principal: no pueden gastar lo que está en otra bodega
create function privado.cuidar_existencia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.existencia < old.existencia and new.existencia < (select coalesce(sum(cantidad), 0) from public.existencias_bodega where producto_id = new.id) then
    raise exception 'en_otra_bodega' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger productos_bodega before update of existencia on public.productos for each row execute function privado.cuidar_existencia();

create function privado.cuidar_bodega() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.activa and not new.activa and exists (select 1 from public.existencias_bodega where bodega_id = new.id and cantidad > 0) then
    raise exception 'bodega_con_producto' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger bodegas_control before update on public.bodegas for each row execute function privado.cuidar_bodega();
revoke all on function privado.trasladar(), privado.cuidar_existencia(), privado.cuidar_bodega() from public;

alter table public.bodegas enable row level security;
alter table public.existencias_bodega enable row level security;
alter table public.traslados enable row level security;
revoke all on public.bodegas, public.existencias_bodega, public.traslados from anon, authenticated;
grant select on public.bodegas, public.existencias_bodega, public.traslados to authenticated;
grant insert (nombre), update (nombre, activa) on public.bodegas to authenticated;
grant insert (producto_id, de, a, cantidad, nota) on public.traslados to authenticated;
create policy bodegas_ver on public.bodegas for select to authenticated using ((select privado.rol()) is not null and (select privado.puede('inventario')));
create policy bodegas_crear on public.bodegas for insert to authenticated with check ((select privado.es_equipo()) and (select privado.puede('inventario')));
create policy bodegas_cambiar on public.bodegas for update to authenticated using ((select privado.es_equipo()) and (select privado.puede('inventario'))) with check ((select privado.es_equipo()) and (select privado.puede('inventario')));
create policy existencias_bodega_ver on public.existencias_bodega for select to authenticated using ((select privado.rol()) is not null and (select privado.puede('inventario')));
create policy traslados_ver on public.traslados for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('inventario')));
create policy traslados_crear on public.traslados for insert to authenticated with check ((select privado.es_equipo()) and (select privado.puede('inventario')));

-- ---------- Fotos de productos ----------
alter table public.productos add column foto text check (foto ~ '^[0-9a-f-]{36}\.jpg$');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('productos', 'productos', true, 524288, array['image/jpeg']);
create policy productos_subir on storage.objects for insert to authenticated with check (bucket_id = 'productos' and (select privado.es_equipo()) and (select privado.puede('inventario')) and name ~ '^[0-9a-f-]{36}\.jpg$');
create function privado.foto_producto(p_id uuid, p_foto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_equipo() or not privado.puede('inventario') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.productos set foto = p_foto where id = p_id;
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
end $$;
create function public.foto_producto(p_id uuid, p_foto text) returns void
language sql security invoker set search_path = '' as $$ select privado.foto_producto(p_id, p_foto) $$;
revoke all on function privado.foto_producto(uuid, text), public.foto_producto(uuid, text) from public, anon;
grant execute on function privado.foto_producto(uuid, text), public.foto_producto(uuid, text) to authenticated;
-- La misma lista de antes, ahora con la foto
drop function public.tienda();
create function public.tienda() returns table (nombre text, marca text, codigo text, tipo text, unidad text, precio numeric, antes numeric, hay boolean, foto text)
language sql stable security definer set search_path = '' as $$
  select p.nombre, p.marca, p.codigo, p.tipo, p.unidad, case when d.x is null then v.precio else greatest(1, round(v.precio * (1 - d.x / 100))) end, case when d.x is not null then v.precio end, p.existencia > 0, p.foto
  from public.productos p left join public.productos_precios v on v.producto_id = p.id
    left join lateral (select max(q.porcentaje) x from public.descuentos q where q.activo and (q.clase is null or q.clase = p.tipo) and q.desde <= (now() at time zone 'America/Bogota')::date and (q.hasta is null or q.hasta >= (now() at time zone 'America/Bogota')::date)) d on true
  where p.publicado and p.activo order by p.nombre limit 1000 $$;
revoke all on function public.tienda() from public;
grant execute on function public.tienda() to anon, authenticated;

-- ---------- Varias personas por empresa cliente ----------
-- Cada persona tiene su propio enlace: se apaga sin tocar el de los demás, y puede ir sin valores
alter table public.portales add column nombre text check (char_length(trim(nombre)) between 2 and 80), add column ve_dinero boolean not null default true;
alter table public.portales drop constraint portales_telefono_key;
create unique index portales_principal on public.portales (telefono) where nombre is null;
create unique index portales_persona on public.portales (telefono, lower(trim(nombre))) where nombre is not null;
grant insert (nombre, ve_dinero) on public.portales to authenticated;
create function privado.apagar_personas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.portales set activo = false where telefono = new.telefono and nombre is not null and activo;
  return null;
end $$;
revoke all on function privado.apagar_personas() from public;
create trigger portales_apagar after update of activo on public.portales for each row when (new.nombre is null and old.activo and not new.activo) execute function privado.apagar_personas();

create or replace function public.mi_cuenta(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('persona', p.nombre, 've_dinero', p.ve_dinero,
    'nombre', (select o.nombre from public.ordenes o where privado.tel(o.telefono) = p.telefono order by o.creada_en desc limit 1),
    'equipos', coalesce((select json_agg(json_build_object('orden', o.numero, 'equipo', o.equipo, 'marca', o.marca, 'modelo', o.modelo, 'serie', o.serie, 'estado', o.estado, 'recibida', o.creada_en, 'prometida', o.prometida,
        'entregada', o.entregada_en, 'falla', o.falla, 'solucion', o.solucion, 'recoge', o.recoge, 'valor', case when p.ve_dinero then o.valor end, 'pagado', case when p.ve_dinero then (select coalesce(sum(g.valor), 0) from public.pagos g where g.orden_id = o.id and g.anulado_en is null) end,
        'garantia', (select json_build_object('hasta', ((coalesce(o.entregada_en, a.creado_en) at time zone 'America/Bogota')::date + make_interval(months => (a.datos->>'meses')::int))::date, 'cubre', a.datos->>'cubre')
          from public.actas a where a.orden_id = o.id and a.tipo = 'garantia' and a.anulado_en is null and o.estado = 'entregado' and a.datos->>'meses' ~ '^\d{1,2}$' order by a.creado_en desc limit 1),
        'cotizacion', (select c.enlace from public.cotizaciones c where p.ve_dinero and c.orden_id = o.id and c.estado = 'enviada' order by c.numero desc limit 1)) order by o.creada_en desc)
      from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado'), '[]'),
    'visitas', coalesce((select json_agg(json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'hora', v.hora, 'equipo', v.equipo, 'estado', v.estado) order by v.fecha)
      from public.visitas v where privado.tel(v.telefono) = p.telefono and v.estado in ('solicitada','confirmada') and v.fecha >= (now() at time zone 'America/Bogota')::date), '[]'),
    'mantenimientos', coalesce((select json_agg(json_build_object('maquina', f.titulo, 'fecha', f.fecha) order by f.fecha)
      from public.fichas f where f.tipo = 'preventivo' and f.estado = 'activa' and privado.tel(f.datos->>'telefono') = p.telefono), '[]'))
  from public.portales p where p.id = p_enlace and p.activo $$;

-- La copia de cada noche también guarda las bodegas
create or replace function privado.respaldar() returns void
language plpgsql security definer set search_path = '' as $$
declare t text; l jsonb; d jsonb := '{}';
begin
  foreach t in array array['public.visitas','public.bloqueos','public.ordenes','public.pagos','public.cotizaciones','public.productos','public.productos_precios','public.movimientos','public.pedidos','public.descuentos','public.gastos','public.recorridos','public.cuentas_pago','public.actas','public.fichas','public.calificaciones','public.cambios','public.portales','public.antes_despues','public.pqr','public.bodegas','public.existencias_bodega','public.traslados','privado.administradores'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %s x', t) into l;
    d := d || jsonb_build_object(split_part(t, '.', 2), l);
  end loop;
  insert into privado.respaldos (datos) values (d);
  delete from privado.respaldos where id not in (select id from privado.respaldos order by id desc limit 15);
end $$;
