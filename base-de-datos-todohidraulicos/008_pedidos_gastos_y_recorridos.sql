-- Pedidos, descuentos, gastos, recorridos con GPS, cuentas de pago y responsable de cada visita.
-- Para deshacer (borra estos datos): quite las políticas visitas_ruta, gastos_* y las demás de este archivo, y luego
--   drop table public.pedidos, public.descuentos, public.gastos, public.ubicaciones, public.recorridos, public.cuentas_pago cascade;
--   alter table public.movimientos drop column pedido_id; alter table public.visitas drop column responsable_id;

create function privado.mi_nombre() returns text
language sql stable security definer set search_path = '' as $$
  select a.nombre from auth.users u join privado.administradores a on a.correo = lower(u.email) where u.id = (select auth.uid()) and a.activo $$;
revoke all on function privado.mi_nombre() from public;
grant execute on function privado.mi_nombre() to authenticated;
create function public.mi_nombre() returns text language sql stable security invoker set search_path = '' as $$ select privado.mi_nombre() $$;
revoke all on function public.mi_nombre() from public, anon;
grant execute on function public.mi_nombre() to authenticated;

-- Mi ruta: el técnico ve solo las visitas que le asignan
alter table public.visitas add column responsable_id uuid references auth.users(id) on delete set null;
create index visitas_responsable on public.visitas (responsable_id);
grant update (responsable_id) on public.visitas to authenticated;
create policy visitas_ruta on public.visitas for select to authenticated
  using (responsable_id = (select auth.uid()) and (select privado.rol()) = 'tecnico' and estado in ('confirmada','terminada'));

-- Pedidos de productos. Al entregarlos salen del inventario y quedan como ventas
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  cliente text not null check (char_length(cliente) between 2 and 120),
  telefono text not null check (char_length(telefono) <= 30 and char_length(regexp_replace(telefono, '\D', '', 'g')) between 7 and 15),
  direccion text check (char_length(direccion) <= 160),
  fecha date not null,
  responsable_id uuid references auth.users(id) on delete set null,
  items jsonb not null,
  total numeric(12,0) not null check (total > 0),
  nota text check (char_length(nota) <= 300),
  estado text not null default 'pendiente' check (estado in ('pendiente','entregado','anulado')),
  medio text check (medio in ('efectivo','transferencia','nequi','tarjeta','otro')),
  entregado_en timestamptz,
  check (estado <> 'entregado' or medio is not null)
);
create index pedidos_creado_por on public.pedidos (creado_por);
create index pedidos_responsable on public.pedidos (responsable_id);
alter table public.movimientos add column pedido_id uuid references public.pedidos(id) on delete restrict,
  add check (pedido_id is null or tipo = 'venta');
create index movimientos_pedido on public.movimientos (pedido_id);

create function privado.pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i jsonb; suma numeric := 0;
begin
  if tg_op = 'INSERT' then
    if jsonb_typeof(new.items) is distinct from 'array' or jsonb_array_length(new.items) not between 1 and 30 then raise exception 'items' using errcode = '23514'; end if;
    for i in select * from jsonb_array_elements(new.items) loop
      if jsonb_typeof(i) <> 'object' or (i - 'p' - 'c' - 'v') <> '{}'::jsonb or jsonb_typeof(i->'c') is distinct from 'number' or jsonb_typeof(i->'v') is distinct from 'number'
         or (i->>'c')::numeric not between 0.01 and 99999 or (i->>'c')::numeric <> round((i->>'c')::numeric, 2)
         or (i->>'v')::numeric not between 1 and 999999999 or round((i->>'c')::numeric * (i->>'v')::numeric) < 1
         or not exists (select 1 from public.productos where id::text = i->>'p' and activo) then raise exception 'items' using errcode = '23514'; end if;
      suma := suma + round((i->>'c')::numeric * (i->>'v')::numeric);
    end loop;
    new.total := suma;
    return new;
  end if;
  if new.estado = old.estado then
    if old.estado <> 'pendiente' then raise exception 'pedido_cerrado' using errcode = 'P0001'; end if;
    new.medio := null;
    return new;
  end if;
  if old.estado = 'pendiente' and new.estado = 'entregado' then
    new.entregado_en := now();
    -- En orden de producto para que dos entregas a la vez no se traben
    insert into public.movimientos (producto_id, tipo, cantidad, valor, medio, cliente, pedido_id)
      select (x->>'p')::uuid, 'venta', (x->>'c')::numeric, round((x->>'c')::numeric * (x->>'v')::numeric), new.medio, new.cliente, new.id
        from jsonb_array_elements(new.items) x order by x->>'p';
  elsif old.estado = 'pendiente' and new.estado = 'anulado' then new.medio := null;
  elsif old.estado = 'entregado' and new.estado = 'anulado' then
    if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
    new.medio := old.medio;
    update public.movimientos set anulado_en = now() where pedido_id = new.id and anulado_en is null;
  else raise exception 'pedido_cerrado' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function privado.pedido() from public;
create trigger pedidos_control before insert or update on public.pedidos for each row execute function privado.pedido();

-- La venta que salió de un pedido se anula con el pedido, no suelta
create function privado.venta_de_pedido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.pedido_id is not null and pg_trigger_depth() < 2 then raise exception 'de_pedido' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function privado.venta_de_pedido() from public;
create trigger movimientos_anular_pedido before update on public.movimientos for each row execute function privado.venta_de_pedido();

create table public.descuentos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 60),
  porcentaje numeric(4,1) not null check (porcentaje between 0.5 and 90),
  clase text check (clase in ('repuesto','aceite','filtro','otro')),
  desde date not null,
  hasta date check (hasta >= desde),
  activo boolean not null default true
);
create table public.cuentas_pago (
  id uuid primary key default gen_random_uuid(),
  banco text not null check (char_length(banco) between 2 and 60),
  tipo text not null check (tipo in ('ahorros','corriente','nequi','daviplata','llave','otro')),
  numero text not null check (char_length(numero) between 3 and 60),
  titular text not null check (char_length(titular) between 2 and 100),
  activa boolean not null default true
);

-- Gastos: cada quien registra y ve los suyos; administración ve todos y puede anular
create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  fecha date not null,
  categoria text not null check (categoria in ('combustible','peajes','viaticos','repuestos','herramienta','nomina','arriendo','servicios','otro')),
  valor numeric(12,0) not null check (valor > 0),
  medio text not null check (medio in ('efectivo','transferencia','nequi','tarjeta','otro')),
  nota text check (char_length(nota) <= 200),
  orden_id uuid references public.ordenes(id) on delete restrict,
  latitud double precision check (latitud between -90 and 90),
  longitud double precision check (longitud between -180 and 180),
  precision_m integer check (precision_m >= 0),
  anulado_en timestamptz,
  check ((latitud is null) = (longitud is null))
);
create index gastos_creado_por on public.gastos (creado_por);
create index gastos_orden on public.gastos (orden_id);
create function privado.gasto_anulado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
  new.anulado_en := now(); return new;
end $$;
revoke all on function privado.gasto_anulado() from public;
create trigger gastos_anular before update on public.gastos for each row execute function privado.gasto_anulado();

-- Recorridos: el empleado los inicia y los termina. Nunca se toma la ubicación sin que él lo active
create table public.recorridos (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  inicio timestamptz not null default now(),
  fin timestamptz,
  nota text check (char_length(nota) <= 120)
);
create unique index recorridos_abierto on public.recorridos (persona_id) where fin is null;
create index recorridos_persona on public.recorridos (persona_id);
create table public.ubicaciones (
  id bigint generated always as identity primary key,
  recorrido_id uuid not null references public.recorridos(id) on delete cascade,
  tomada_en timestamptz not null default now(),
  latitud double precision not null check (latitud between -90 and 90),
  longitud double precision not null check (longitud between -180 and 180),
  precision_m integer check (precision_m >= 0)
);
create index ubicaciones_recorrido on public.ubicaciones (recorrido_id, tomada_en);
create function privado.recorrido_fin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.fin is not null then raise exception 'ya_termino' using errcode = 'P0001'; end if;
  new.fin := now(); return new;
end $$;
-- Solo puntos de un recorrido propio y abierto, máximo uno cada 20 segundos
create function privado.ubicacion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.recorridos where id = new.recorrido_id and persona_id = auth.uid() and fin is null for update;
  if not found then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if exists (select 1 from public.ubicaciones where recorrido_id = new.recorrido_id and tomada_en > now() - interval '20 seconds') then return null; end if;
  return new;
end $$;
revoke all on function privado.recorrido_fin(), privado.ubicacion() from public;
create trigger recorridos_fin before update on public.recorridos for each row execute function privado.recorrido_fin();
create trigger ubicaciones_control before insert on public.ubicaciones for each row execute function privado.ubicacion();

alter table public.pedidos enable row level security;
alter table public.descuentos enable row level security;
alter table public.cuentas_pago enable row level security;
alter table public.gastos enable row level security;
alter table public.recorridos enable row level security;
alter table public.ubicaciones enable row level security;
revoke all on public.pedidos, public.descuentos, public.cuentas_pago, public.gastos, public.recorridos, public.ubicaciones from anon, authenticated;
grant select on public.pedidos, public.descuentos, public.cuentas_pago, public.gastos, public.recorridos, public.ubicaciones to authenticated;
grant insert (cliente, telefono, direccion, fecha, responsable_id, items, nota), update (estado, medio, fecha, responsable_id) on public.pedidos to authenticated;
grant insert (nombre, porcentaje, clase, desde, hasta), update (nombre, porcentaje, clase, desde, hasta, activo) on public.descuentos to authenticated;
grant insert (banco, tipo, numero, titular), update (banco, tipo, numero, titular, activa) on public.cuentas_pago to authenticated;
grant insert (fecha, categoria, valor, medio, nota, orden_id, latitud, longitud, precision_m), update (anulado_en) on public.gastos to authenticated;
grant insert (nota), update (fin) on public.recorridos to authenticated;
grant insert (recorrido_id, latitud, longitud, precision_m) on public.ubicaciones to authenticated;

create policy pedidos_ver on public.pedidos for select to authenticated using ((select privado.es_equipo()));
create policy pedidos_crear on public.pedidos for insert to authenticated with check ((select privado.es_equipo()));
create policy pedidos_cambiar on public.pedidos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
create policy descuentos_ver on public.descuentos for select to authenticated using ((select privado.es_equipo()));
create policy descuentos_crear on public.descuentos for insert to authenticated with check ((select privado.es_admin()));
create policy descuentos_cambiar on public.descuentos for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy cuentas_ver on public.cuentas_pago for select to authenticated using ((select privado.es_equipo()));
create policy cuentas_crear on public.cuentas_pago for insert to authenticated with check ((select privado.es_admin()));
create policy cuentas_cambiar on public.cuentas_pago for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy gastos_ver on public.gastos for select to authenticated
  using ((select privado.es_admin()) or (creado_por = (select auth.uid()) and (select privado.rol()) is not null));
create policy gastos_crear on public.gastos for insert to authenticated
  with check ((select privado.rol()) is not null and creado_por = (select auth.uid()) and (orden_id is null or exists (select 1 from public.ordenes o where o.id = orden_id)));
create policy gastos_anular on public.gastos for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy recorridos_ver on public.recorridos for select to authenticated
  using ((select privado.es_admin()) or (persona_id = (select auth.uid()) and (select privado.rol()) is not null));
create policy recorridos_crear on public.recorridos for insert to authenticated with check ((select privado.rol()) is not null and persona_id = (select auth.uid()));
create policy recorridos_terminar on public.recorridos for update to authenticated
  using (persona_id = (select auth.uid()) and (select privado.rol()) is not null) with check (persona_id = (select auth.uid()));
create policy ubicaciones_ver on public.ubicaciones for select to authenticated using (exists (select 1 from public.recorridos r where r.id = recorrido_id));
create policy ubicaciones_crear on public.ubicaciones for insert to authenticated with check ((select privado.rol()) is not null);
