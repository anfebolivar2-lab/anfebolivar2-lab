-- Devoluciones, saldo a favor, pago mixto, opciones, versiones y fotos de la cotización, cuentas de dinero y gastos con soporte.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop table public.cotizaciones_fotos, public.saldos; drop function public.cotizacion_vista(uuid), privado.movimiento_saldo(), privado.pago_saldo(), privado.saldo(), privado.foto_cotizacion(), privado.cuenta_valida();
--   vuelva a crear movimiento (007), pago y cotizacion (005), ver_cotizacion (009), auditar (014), ficha_clase (020), acta (021) y respaldar (018); las columnas nuevas pueden quedarse.

-- ---------- Libretas nuevas ----------
insert into privado.clases (tipo, quien, modulo, aviso) values
  ('cuentadinero', 'O', 'gastos', null), ('trasladodinero', 'O', 'gastos', null), ('ventaespera', 'O', 'inventario', null),
  ('categoriagasto', 'L', null, null), ('descuentocantidad', 'L', 'inventario', null), ('firmavendedor', 'P', null, null);
do $$
declare d text := pg_get_functiondef('privado.ficha_clase()'::regprocedure); n text;
begin
  n := replace(d, 'if new.tipo = ''avisoweb''', 'if new.tipo = ''trasladodinero'' and new.estado = ''activa'' and (jsonb_typeof(new.datos->''valor'') = ''number'' and (new.datos->>''valor'')::numeric between 1 and 999999999
      and new.fecha is not null and new.datos->>''de'' is distinct from new.datos->>''a'') is not true then raise exception ''traslado'' using errcode = ''23514''; end if;
  if new.tipo = ''avisoweb''');
  if n = d then raise exception 'ficha_clase cambió: revise la migración'; end if;
  execute n;
end $$;

-- ---------- Saldo a favor: entra con una devolución y sale con una compra o un pago. Solo lo escribe el sistema ----------
create table public.saldos (
  id uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  telefono text not null check (telefono ~ '^[0-9]{7,10}$'),
  cliente text check (char_length(cliente) <= 120),
  valor numeric(12,0) not null check (valor <> 0),
  motivo text not null check (char_length(motivo) <= 200),
  movimiento_id uuid references public.movimientos(id) on delete restrict,
  pago_id uuid references public.pagos(id) on delete restrict
);
create index saldos_telefono on public.saldos (telefono);
create index saldos_movimiento on public.saldos (movimiento_id);
create index saldos_pago on public.saldos (pago_id);
create index saldos_creado_por on public.saldos (creado_por);
create function privado.saldo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Uno por uno por cliente: dos compras a la vez no pueden gastar el mismo saldo
  perform pg_advisory_xact_lock(hashtextextended('saldo:' || new.telefono, 0));
  if new.valor < 0 and (select coalesce(sum(valor), 0) from public.saldos where telefono = new.telefono) + new.valor < 0 then
    raise exception 'sin_saldo' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function privado.saldo() from public;
create trigger saldos_control before insert on public.saldos for each row execute function privado.saldo();
alter table public.saldos enable row level security;
revoke all on public.saldos from anon, authenticated;
grant select on public.saldos to authenticated;
create policy saldos_ver on public.saldos for select to authenticated using ((select privado.es_equipo()) and ((select privado.puede('inventario')) or (select privado.puede('dinero'))));

-- ---------- Devolución de una venta, pago mixto y teléfono en la venta ----------
alter table public.movimientos
  add column venta_id uuid references public.movimientos(id) on delete restrict,
  add column telefono text check (telefono ~ '^[0-9]{7,10}$'),
  add column reparto jsonb,
  add column referencia text check (char_length(referencia) <= 60),
  drop constraint movimientos_tipo_check, drop constraint movimientos_medio_check, drop constraint movimientos_check1;
alter table public.movimientos
  add constraint movimientos_tipo_check check (tipo in ('entrada','salida','devolucion','conteo','venta','retorno')),
  add constraint movimientos_medio_check check (medio in ('efectivo','transferencia','nequi','tarjeta','otro','saldo') or (medio = 'mixto' and tipo = 'venta')),
  add constraint movimientos_check1 check ((tipo in ('venta','retorno')) = (valor is not null) and (tipo in ('venta','retorno')) = (medio is not null)
    and (tipo in ('venta','retorno') or (cliente is null and telefono is null and referencia is null)) and (tipo = 'venta' or anulado_en is null)),
  add constraint movimientos_retorno check ((tipo = 'retorno') = (venta_id is not null)),
  add constraint movimientos_mixto check ((medio is not distinct from 'mixto') = (reparto is not null));
create index movimientos_venta on public.movimientos (venta_id);
grant insert (venta_id, telefono, reparto, referencia) on public.movimientos to authenticated;

create or replace function privado.movimiento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.productos; v public.movimientos; e text; usado numeric; devuelto numeric; k record;
begin
  -- Anular una venta devuelve la cantidad al inventario. Solo administración, y una sola vez
  if tg_op = 'UPDATE' then
    if old.anulado_en is not null or old.tipo <> 'venta' then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
    if exists (select 1 from public.movimientos where venta_id = old.id) then raise exception 'tiene_retorno' using errcode = 'P0001'; end if;
    update public.productos set existencia = existencia + old.cantidad where id = old.producto_id;
    new.anulado_en := now();
    return new;
  end if;
  -- La venta se bloquea antes que el producto, igual que al anular: así no se traban entre sí
  if new.tipo = 'retorno' then
    select * into v from public.movimientos where id = new.venta_id for update;
    if v.id is null or v.tipo <> 'venta' or v.producto_id <> new.producto_id then raise exception 'venta_invalida' using errcode = 'P0001'; end if;
    if v.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
    if char_length(trim(coalesce(new.nota, ''))) < 3 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
    select coalesce(sum(cantidad), 0), coalesce(sum(valor), 0) into usado, devuelto from public.movimientos where venta_id = v.id;
    if usado + new.cantidad > v.cantidad or devuelto + new.valor > v.valor or new.valor > ceil(v.valor * new.cantidad / v.cantidad) then raise exception 'devuelve_mas' using errcode = 'P0001'; end if;
    new.cliente := coalesce(new.cliente, v.cliente);
  end if;
  if new.medio = 'mixto' then
    if jsonb_typeof(new.reparto) is distinct from 'object' then raise exception 'reparto' using errcode = '23514'; end if;
    usado := 0;
    for k in select * from jsonb_each(new.reparto) loop
      if k.key not in ('efectivo','transferencia','nequi','tarjeta','otro') or jsonb_typeof(k.value) <> 'number' or (k.value #>> '{}')::numeric <= 0 or (k.value #>> '{}')::numeric <> round((k.value #>> '{}')::numeric) then raise exception 'reparto' using errcode = '23514'; end if;
      usado := usado + (k.value #>> '{}')::numeric;
    end loop;
    if usado <> new.valor then raise exception 'reparto' using errcode = '23514'; end if;
  end if;
  if new.medio = 'saldo' and new.telefono is null then raise exception 'falta_telefono' using errcode = 'P0001'; end if;
  select * into r from public.productos where id = new.producto_id for update;
  if new.orden_id is not null then
    select estado into e from public.ordenes where id = new.orden_id;
    if privado.rol() = 'tecnico' and e in ('entregado','anulado') then raise exception 'sin_permiso' using errcode = '42501'; end if;
    if e = 'anulado' and new.tipo = 'salida' then raise exception 'orden_anulada' using errcode = 'P0001'; end if;
  end if;
  if not r.activo and new.tipo not in ('devolucion','retorno') then raise exception 'producto_retirado' using errcode = 'P0001'; end if;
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
create function privado.movimiento_saldo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.medio is distinct from 'saldo' then return null; end if;
  if tg_op = 'UPDATE' then
    if old.anulado_en is null and new.anulado_en is not null then
      insert into public.saldos (telefono, cliente, valor, motivo, movimiento_id) values (new.telefono, new.cliente, new.valor, 'Venta anulada', new.id);
    end if;
  else
    insert into public.saldos (telefono, cliente, valor, motivo, movimiento_id)
      values (new.telefono, new.cliente, case new.tipo when 'venta' then -new.valor else new.valor end, case new.tipo when 'venta' then 'Compra de mostrador' else left('Devolución: ' || new.nota, 200) end, new.id);
  end if;
  return null;
end $$;
revoke all on function privado.movimiento_saldo() from public;
create trigger movimientos_z_saldo after insert or update on public.movimientos for each row execute function privado.movimiento_saldo();

-- ---------- Cuentas de dinero: bancos y caja menor ----------
create function privado.cuenta_valida() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.cuenta_id is not null and not exists (select 1 from public.fichas where id = new.cuenta_id and tipo = 'cuentadinero' and estado = 'activa') then raise exception 'cuenta_invalida' using errcode = 'P0001'; end if;
  if tg_table_name = 'gastos' and (to_jsonb(new)->>'vehiculo_id') is not null and not exists (select 1 from public.fichas where id = (to_jsonb(new)->>'vehiculo_id')::uuid and tipo = 'vehiculo') then raise exception 'vehiculo_invalido' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function privado.cuenta_valida() from public;

-- ---------- Pagos: con saldo a favor, repartidos entre varias órdenes y con número de comprobante ----------
alter table public.pagos
  add column referencia text check (char_length(referencia) <= 60),
  add column grupo uuid,
  add column cuenta_id uuid references public.fichas(id) on delete restrict,
  drop constraint pagos_medio_check;
alter table public.pagos add constraint pagos_medio_check check (medio in ('efectivo','transferencia','nequi','tarjeta','otro','saldo'));
create index pagos_cuenta on public.pagos (cuenta_id);
grant insert (referencia, grupo, cuenta_id) on public.pagos to authenticated;
create trigger pagos_cuenta before insert on public.pagos for each row execute function privado.cuenta_valida();
create function privado.pago_saldo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if new.medio <> 'saldo' or (tg_op = 'UPDATE' and (old.anulado_en is not null or new.anulado_en is null)) then return null; end if;
  select numero, nombre, right(regexp_replace(telefono, '\D', '', 'g'), 10) tel into o from public.ordenes where id = new.orden_id;
  insert into public.saldos (telefono, cliente, valor, motivo, pago_id)
    values (o.tel, o.nombre, case tg_op when 'INSERT' then -new.valor else new.valor end, case tg_op when 'INSERT' then 'Pago de la orden ' else 'Pago anulado de la orden ' end || o.numero, new.id);
  return null;
end $$;
revoke all on function privado.pago_saldo() from public;
create trigger pagos_z_saldo after insert or update on public.pagos for each row execute function privado.pago_saldo();

-- ---------- Gastos: categoría propia, soporte, vehículo y cuenta de donde salió ----------
alter table public.gastos
  add column detalle text check (char_length(detalle) between 2 and 60),
  add column soporte text check (soporte in ('factura','recibo','no')),
  add column referencia text check (char_length(referencia) <= 60),
  add column vehiculo_id uuid references public.fichas(id) on delete restrict,
  add column cuenta_id uuid references public.fichas(id) on delete restrict;
create index gastos_vehiculo on public.gastos (vehiculo_id);
create index gastos_cuenta on public.gastos (cuenta_id);
grant insert (detalle, soporte, referencia, vehiculo_id, cuenta_id) on public.gastos to authenticated;
create trigger gastos_cuenta before insert on public.gastos for each row execute function privado.cuenta_valida();

-- ---------- Cotizaciones: opciones, versiones, condiciones y saber si el cliente la abrió ----------
alter table public.cotizaciones
  add column grupo uuid,
  add column nivel text check (nivel in ('basica','recomendada','completa')),
  add column version smallint not null default 1,
  add column version_de uuid references public.cotizaciones(id) on delete restrict,
  add column condiciones jsonb not null default '{}',
  add column vista_en timestamptz,
  add column vista_ultima timestamptz,
  add column vistas integer not null default 0,
  drop constraint cotizaciones_estado_check;
alter table public.cotizaciones
  add constraint cotizaciones_estado_check check (estado in ('enviada','aceptada','rechazada','reemplazada')),
  add constraint cotizaciones_opcion check (nivel is null or grupo is not null),
  add constraint cotizaciones_condiciones check (jsonb_typeof(condiciones) = 'object' and (condiciones - array['plazo','garantia','pago','autores','dto','dtodias']) = '{}'::jsonb and length(condiciones::text) <= 1500
    and (condiciones->'dto' is null or (jsonb_typeof(condiciones->'dto') = 'number' and (condiciones->>'dto')::numeric between 0.5 and 50 and jsonb_typeof(condiciones->'dtodias') = 'number' and (condiciones->>'dtodias')::numeric between 1 and 90) is true));
create index cotizaciones_grupo on public.cotizaciones (grupo);
create index cotizaciones_version on public.cotizaciones (version_de);
grant insert (grupo, nivel, version_de, condiciones) on public.cotizaciones to authenticated;

create or replace function privado.cotizacion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i jsonb; suma numeric := 0; v public.cotizaciones;
begin
  if tg_op = 'UPDATE' then
    if old.estado = 'reemplazada' and new.estado is distinct from old.estado then raise exception 'cotizacion_cerrada' using errcode = 'P0001'; end if;
    if new.estado = 'aceptada' and old.estado <> 'aceptada' then
      update public.cotizaciones set estado = 'rechazada' where orden_id = new.orden_id and id <> new.id and estado = 'aceptada';
      -- Al escoger una opción, las otras del mismo grupo dejan de valer
      update public.cotizaciones set estado = 'reemplazada' where orden_id = new.orden_id and id <> new.id and grupo = new.grupo and estado = 'enviada';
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
  -- Un grupo de opciones es de una sola orden: el enlace de un cliente nunca muestra la cotización de otro
  if new.grupo is not null and exists (select 1 from public.cotizaciones where grupo = new.grupo and orden_id <> new.orden_id) then raise exception 'otra_orden' using errcode = 'P0001'; end if;
  if new.version_de is not null then
    select * into v from public.cotizaciones where id = new.version_de for update;
    if v.id is null or v.orden_id <> new.orden_id then raise exception 'otra_orden' using errcode = 'P0001'; end if;
    if v.estado in ('aceptada','reemplazada') then raise exception 'cotizacion_cerrada' using errcode = 'P0001'; end if;
    new.version := v.version + 1;
    update public.cotizaciones set estado = 'reemplazada' where id = v.id and estado = 'enviada';
  end if;
  return new;
end $$;

-- Fotos pequeñas del daño. Van en su propia tabla para que la lista de cotizaciones siga cargando rápido
create table public.cotizaciones_fotos (
  id uuid primary key default gen_random_uuid(),
  cotizacion_id uuid not null references public.cotizaciones(id) on delete restrict,
  creada_en timestamptz not null default clock_timestamp(),
  creada_por uuid default auth.uid() references auth.users(id) on delete set null,
  renglon smallint check (renglon between 0 and 29),
  texto text check (char_length(texto) <= 120),
  imagen text not null check (char_length(imagen) between 100 and 160000 and imagen ~ '^/9j/[A-Za-z0-9+/]+=*$')
);
create index cotizaciones_fotos_cual on public.cotizaciones_fotos (cotizacion_id);
create index cotizaciones_fotos_quien on public.cotizaciones_fotos (creada_por);
create function privado.foto_cotizacion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  select estado into e from public.cotizaciones where id = new.cotizacion_id for update;
  if e is distinct from 'enviada' then raise exception 'cotizacion_cerrada' using errcode = 'P0001'; end if;
  if (select count(*) from public.cotizaciones_fotos where cotizacion_id = new.cotizacion_id) >= 4 then raise exception 'muchas_fotos' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function privado.foto_cotizacion() from public;
create trigger cotizaciones_fotos_control before insert on public.cotizaciones_fotos for each row execute function privado.foto_cotizacion();
alter table public.cotizaciones_fotos enable row level security;
revoke all on public.cotizaciones_fotos from anon, authenticated;
grant select, insert (cotizacion_id, renglon, texto, imagen) on public.cotizaciones_fotos to authenticated;
create policy cotizaciones_fotos_ver on public.cotizaciones_fotos for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('dinero')));
create policy cotizaciones_fotos_crear on public.cotizaciones_fotos for insert to authenticated with check ((select privado.es_equipo()) and (select privado.puede('dinero')));

create or replace function public.ver_cotizacion(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('numero', c.numero, 'orden', o.numero, 'nombre', o.nombre, 'equipo', concat_ws(' ', o.equipo, o.marca, o.modelo), 'items', c.items, 'iva', c.iva, 'total', c.total, 'nota', c.nota,
    'estado', c.estado, 'creada', c.creada_en, 'hasta', (c.creada_en at time zone 'America/Bogota')::date + c.dias, 'nivel', c.nivel, 'version', c.version, 'condiciones', c.condiciones,
    'fotos', (select coalesce(json_agg(json_build_object('r', f.renglon, 't', f.texto, 'i', f.imagen) order by f.renglon nulls last, f.creada_en), '[]') from public.cotizaciones_fotos f where f.cotizacion_id = c.id),
    'opciones', (select coalesce(json_agg(json_build_object('enlace', g.enlace, 'nivel', g.nivel, 'total', g.total, 'numero', g.numero) order by array_position(array['basica','recomendada','completa'], g.nivel), g.numero), '[]')
      from public.cotizaciones g where c.estado = 'enviada' and g.grupo = c.grupo and g.orden_id = c.orden_id and g.nivel is not null and g.estado = 'enviada'),
    'nueva', (select g.enlace from public.cotizaciones g where c.estado = 'reemplazada' and g.version_de = c.id and g.estado in ('enviada','aceptada') limit 1),
    'abierta', c.estado = 'enviada' and o.estado not in ('entregado','anulado') and (now() at time zone 'America/Bogota')::date <= (c.creada_en at time zone 'America/Bogota')::date + c.dias)
  from public.cotizaciones c join public.ordenes o on o.id = c.orden_id where c.enlace = p_enlace $$;
-- La página del cliente avisa que la abrió. Cuenta una vez por minuto como mucho
create function public.cotizacion_vista(p_enlace uuid) returns void
language sql security definer set search_path = '' as $$
  update public.cotizaciones set vista_en = coalesce(vista_en, now()), vista_ultima = now(), vistas = least(vistas + 1, 9999)
   where enlace = p_enlace and (vista_ultima is null or vista_ultima < now() - interval '1 minute') $$;
revoke all on function public.cotizacion_vista(uuid) from public;
grant execute on function public.cotizacion_vista(uuid) to anon, authenticated;

-- Que el cliente la abra no es un cambio: no va al historial
do $$
declare d text := pg_get_functiondef('privado.auditar()'::regprocedure); n text;
begin
  n := replace(d, '''enlace'',''creado_en''', '''enlace'',''creado_en'',''vista_en'',''vista_ultima'',''vistas''');
  if n = d then raise exception 'auditar cambió: revise la migración'; end if;
  execute n;
end $$;

-- ---------- Acuerdo de pago firmado: cuotas e interés solo si el cliente firmó ----------
alter table public.actas drop constraint actas_tipo_check, drop constraint actas_firma;
alter table public.actas
  add constraint actas_tipo_check check (tipo in ('recibe','entrega','revision','presion','calidad','seguridad','tiempo','externo','garantia','camino','llegada','informe','mensaje','pausa','desarme','medidas','paso','fecha','acuerdo')),
  add constraint actas_firma check (tipo not in ('recibe','entrega','desarme','acuerdo') or (char_length(datos->>'nombre') between 2 and 120 and char_length(datos->>'trazo') between 12 and 50000 and datos->>'trazo' ~ '^M[ML0-9 .-]+$') is true),
  add constraint actas_acuerdo check (tipo <> 'acuerdo' or (orden_id is not null and jsonb_typeof(datos->'valor') = 'number' and (datos->>'valor')::numeric between 1 and 999999999999
    and jsonb_typeof(datos->'cuotas') = 'number' and (datos->>'cuotas')::numeric in (1,2,3,4,5,6,7,8,9,10,11,12,18,24) and datos->>'primera' ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    and jsonb_typeof(datos->'tasa') = 'number' and (datos->>'tasa')::numeric between 0 and 2) is true);
do $$
declare d text := pg_get_functiondef('privado.acta()'::regprocedure); n text;
begin
  n := replace(d, 'if new.tipo = ''tiempo'' then', 'if new.tipo = ''acuerdo'' and (not privado.es_equipo() or not privado.puede(''dinero'')) then raise exception ''sin_permiso'' using errcode = ''42501''; end if;
    if new.tipo = ''tiempo'' then');
  if n = d then raise exception 'acta cambió: revise la migración'; end if;
  execute n;
end $$;

-- La copia de cada noche también guarda los saldos
do $$
declare d text := pg_get_functiondef('privado.respaldar()'::regprocedure); n text;
begin
  n := replace(d, '''public.traslados'',', '''public.traslados'',''public.saldos'',');
  if n = d then raise exception 'respaldar cambió: revise la migración'; end if;
  execute n;
end $$;
