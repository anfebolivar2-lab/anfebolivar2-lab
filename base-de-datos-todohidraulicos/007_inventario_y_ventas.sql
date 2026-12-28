-- Inventario de repuestos, aceites y filtros, y ventas de mostrador. La cantidad solo cambia con movimientos, que no se editan ni se borran.
-- Para deshacer (borra el inventario): drop table public.movimientos, public.productos_precios, public.productos;
--   drop function public.guardar_producto(jsonb), privado.guardar_producto(jsonb), privado.movimiento();
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 100),
  tipo text not null default 'repuesto' check (tipo in ('repuesto','aceite','filtro','otro')),
  codigo text check (char_length(codigo) between 1 and 40),
  marca text check (char_length(marca) <= 60),
  ubicacion text check (char_length(ubicacion) <= 80),
  unidad text not null default 'unidad' check (unidad in ('unidad','juego','metro','litro','cuarto','galon','balde','tambor','kilo')),
  minimo numeric(10,2) not null default 0 check (minimo >= 0),
  existencia numeric(10,2) not null default 0 check (existencia >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create unique index productos_codigo on public.productos (lower(codigo));
create unique index productos_nombre on public.productos (lower(nombre), lower(coalesce(marca, '')), lower(coalesce(codigo, '')));
-- Aparte, para que el técnico no vea el dinero
create table public.productos_precios (
  producto_id uuid primary key references public.productos(id) on delete restrict,
  costo numeric(12,0) check (costo >= 0),
  precio numeric(12,0) check (precio >= 0)
);
create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete restrict,
  orden_id uuid references public.ordenes(id) on delete restrict,
  tipo text not null check (tipo in ('entrada','salida','devolucion','conteo','venta')),
  cantidad numeric(10,2) not null check (cantidad >= 0 and (cantidad > 0 or tipo = 'conteo')),
  queda numeric(10,2) not null,
  nota text check (char_length(nota) <= 200),
  -- Solo en las ventas de mostrador
  valor numeric(12,0) check (valor > 0),
  medio text check (medio in ('efectivo','transferencia','nequi','tarjeta','otro')),
  cliente text check (char_length(cliente) <= 120),
  anulado_en timestamptz,
  creado_en timestamptz not null default clock_timestamp(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  check ((tipo = 'venta') = (valor is not null) and (tipo = 'venta') = (medio is not null) and (tipo = 'venta' or (cliente is null and anulado_en is null))),
  check (case tipo when 'devolucion' then orden_id is not null when 'salida' then true else orden_id is null end)
);
create index movimientos_producto on public.movimientos (producto_id);
create index movimientos_orden on public.movimientos (orden_id);
create index movimientos_creado_por on public.movimientos (creado_por);

create function privado.movimiento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.productos; e text; usado numeric;
begin
  -- Anular una venta devuelve la cantidad al inventario. Solo administración, y una sola vez
  if tg_op = 'UPDATE' then
    if old.anulado_en is not null or old.tipo <> 'venta' then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
    update public.productos set existencia = existencia + old.cantidad where id = old.producto_id;
    new.anulado_en := now();
    return new;
  end if;
  select * into r from public.productos where id = new.producto_id for update;
  if new.orden_id is not null then
    select estado into e from public.ordenes where id = new.orden_id;
    if privado.rol() = 'tecnico' and e in ('entregado','anulado') then raise exception 'sin_permiso' using errcode = '42501'; end if;
    if e = 'anulado' and new.tipo = 'salida' then raise exception 'orden_anulada' using errcode = 'P0001'; end if;
  end if;
  if not r.activo and new.tipo <> 'devolucion' then raise exception 'producto_retirado' using errcode = 'P0001'; end if;
  if new.tipo in ('salida','venta') and new.cantidad > r.existencia then raise exception 'sin_existencia' using errcode = 'P0001'; end if;
  if new.tipo = 'devolucion' then
    select coalesce(sum(case tipo when 'salida' then cantidad else -cantidad end), 0) into usado
      from public.movimientos where orden_id = new.orden_id and producto_id = new.producto_id;
    if new.cantidad > usado then raise exception 'devuelve_mas' using errcode = 'P0001'; end if;
  end if;
  new.queda := case new.tipo when 'conteo' then new.cantidad when 'salida' then r.existencia - new.cantidad when 'venta' then r.existencia - new.cantidad else r.existencia + new.cantidad end;
  update public.productos set existencia = new.queda where id = r.id;
  return new;
end $$;
revoke all on function privado.movimiento() from public;
create trigger movimientos_control before insert or update on public.movimientos for each row execute function privado.movimiento();

-- Crear o cambiar un producto con sus precios, todo o nada
create function privado.guardar_producto(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i uuid := (p->>'id')::uuid; t record;
begin
  if not privado.es_equipo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select trim(p->>'nombre') nombre, coalesce(p->>'tipo', 'repuesto') tipo, nullif(trim(p->>'codigo'), '') codigo, nullif(trim(p->>'marca'), '') marca, nullif(trim(p->>'ubicacion'), '') ubicacion,
         coalesce(p->>'unidad', 'unidad') unidad, coalesce((p->>'minimo')::numeric, 0) minimo, coalesce((p->>'activo')::boolean, true) activo into t;
  if i is null then
    insert into public.productos (nombre, tipo, codigo, marca, ubicacion, unidad, minimo) values (t.nombre, t.tipo, t.codigo, t.marca, t.ubicacion, t.unidad, t.minimo) returning id into i;
    if coalesce((p->>'cantidad')::numeric, 0) > 0 then
      insert into public.movimientos (producto_id, tipo, cantidad, nota) values (i, 'entrada', (p->>'cantidad')::numeric, 'Cantidad inicial');
    end if;
  else
    update public.productos set nombre = t.nombre, tipo = t.tipo, codigo = t.codigo, marca = t.marca, ubicacion = t.ubicacion, unidad = t.unidad, minimo = t.minimo, activo = t.activo where id = i;
    if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
  end if;
  insert into public.productos_precios values (i, (p->>'costo')::numeric, (p->>'precio')::numeric)
    on conflict (producto_id) do update set costo = excluded.costo, precio = excluded.precio;
  return i;
end $$;
revoke all on function privado.guardar_producto(jsonb) from public;
grant execute on function privado.guardar_producto(jsonb) to authenticated;
create function public.guardar_producto(p jsonb) returns uuid
language sql security invoker set search_path = '' as $$ select privado.guardar_producto(p) $$;
revoke all on function public.guardar_producto(jsonb) from public, anon;
grant execute on function public.guardar_producto(jsonb) to authenticated;

alter table public.productos enable row level security;
alter table public.productos_precios enable row level security;
alter table public.movimientos enable row level security;
revoke all on public.productos, public.productos_precios, public.movimientos from anon, authenticated;
grant select on public.productos, public.productos_precios, public.movimientos to authenticated;
grant insert (producto_id, orden_id, tipo, cantidad, nota, valor, medio, cliente), update (anulado_en) on public.movimientos to authenticated;
create policy productos_ver on public.productos for select to authenticated using ((select privado.rol()) is not null);
create policy precios_ver on public.productos_precios for select to authenticated using ((select privado.es_equipo()));
-- El técnico solo mueve productos de las órdenes que tiene asignadas (la consulta a ordenes ya aplica ese permiso)
create policy movimientos_ver on public.movimientos for select to authenticated
  using ((select privado.es_equipo()) or exists (select 1 from public.ordenes o where o.id = orden_id));
create policy movimientos_crear on public.movimientos for insert to authenticated
  with check ((select privado.es_equipo()) or exists (select 1 from public.ordenes o where o.id = orden_id));
create policy movimientos_anular on public.movimientos for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
