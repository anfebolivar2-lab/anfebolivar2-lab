-- El proveedor confirma sus pedidos con un enlace, el mes cerrado pide permiso y calidad firma antes de terminar.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop trigger pagos_mes on public.pagos; drop trigger gastos_mes on public.gastos; drop trigger movimientos_mes on public.movimientos; drop trigger ordenes_calidad on public.ordenes;
--   drop function privado.mes_cerrado(), privado.exige_calidad(), public.ver_proveedor(uuid), public.confirmar_compra(uuid,uuid,date,text), privado.compra_visible(public.fichas,text); La tabla nueva puede quedarse.

insert into privado.clases (tipo, quien, modulo, aviso) values
  ('cierreinv','O','inventario',null), ('reservaanticipo','O','inventario',null), ('reto','T',null,null), ('asalvo','T',null,null), ('evacuando','T',null,null), ('calidadobliga','L',null,null), ('mescerrado','J',null,null), ('permisomes','J',null,null);

-- ---------- Mes cerrado: anular pagos, gastos o movimientos de esas fechas necesita un permiso con motivo ----------
create function privado.mes_cerrado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare dia date;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    dia := case when tg_table_name = 'gastos' then (to_jsonb(old)->>'fecha')::date else (old.creado_en at time zone 'America/Bogota')::date end;
  else dia := (to_jsonb(new)->>'fecha')::date; end if;
  if exists (select 1 from public.fichas f where f.tipo = 'mescerrado' and f.estado = 'activa' and f.fecha >= dia)
     and not exists (select 1 from public.fichas f where f.tipo = 'permisomes' and f.estado = 'activa' and f.hasta >= (now() at time zone 'America/Bogota')::date) then
    raise exception 'mes_cerrado' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function privado.mes_cerrado() from public;
create trigger pagos_mes before update of anulado_en on public.pagos for each row execute function privado.mes_cerrado();
create trigger movimientos_mes before update of anulado_en on public.movimientos for each row execute function privado.mes_cerrado();
create trigger gastos_mes before insert or update on public.gastos for each row execute function privado.mes_cerrado();

-- ---------- Punto de revisión obligatorio: sin el acta de calidad la orden no pasa a «listo» ----------
create function privado.exige_calidad() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (select 1 from public.fichas f where f.tipo = 'calidadobliga' and f.estado = 'activa')
     and not exists (select 1 from public.actas a where a.orden_id = new.id and a.tipo = 'calidad' and a.anulado_en is null) then
    raise exception 'falta_calidad' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function privado.exige_calidad() from public;
create trigger ordenes_calidad before update of estado on public.ordenes for each row when (new.estado = 'listo' and old.estado is distinct from new.estado) execute function privado.exige_calidad();

-- ---------- Enlace privado de cada proveedor ----------
create table public.proveedor_enlaces (
  ficha_id uuid primary key references public.fichas(id) on delete cascade,
  enlace uuid not null unique default gen_random_uuid(),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
alter table public.proveedor_enlaces enable row level security;
revoke all on public.proveedor_enlaces from anon, authenticated;
grant select, insert (ficha_id), update (activo) on public.proveedor_enlaces to authenticated;
create policy proveedor_enlaces_ver on public.proveedor_enlaces for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('inventario')));
create policy proveedor_enlaces_crear on public.proveedor_enlaces for insert to authenticated
  with check ((select privado.es_equipo()) and (select privado.puede('inventario')) and exists (select 1 from public.fichas f where f.id = ficha_id and f.tipo = 'proveedor' and f.estado = 'activa'));
create policy proveedor_enlaces_cambiar on public.proveedor_enlaces for update to authenticated
  using ((select privado.es_equipo()) and (select privado.puede('inventario'))) with check ((select privado.es_equipo()) and (select privado.puede('inventario')));

-- Una compra que todavía espera la aprobación de la administración no se le muestra
create function privado.compra_visible(c public.fichas, proveedor text) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.tipo = 'compra' and c.estado = 'activa' and lower(trim(c.titulo)) = lower(trim(proveedor))
    and (coalesce(c.datos->>'aprobada', '') = 'true' or (select coalesce(sum((i->>'c')::numeric * (i->>'v')::numeric), 0) from jsonb_array_elements(c.datos->'items') i)
      <= coalesce((select min((l.datos->>'valor')::numeric) from public.fichas l where l.tipo = 'limitecompra' and l.estado = 'activa' and l.datos->>'valor' ~ '^\d+(\.\d+)?$'), 'infinity'::numeric)) $$;
create function public.ver_proveedor(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('proveedor', p.titulo, 'pedidos', coalesce((select json_agg(json_build_object('id', c.id, 'pedida', c.creado_en, 'fecha', c.fecha, 'confirma', c.datos->'confirma',
      'items', (select json_agg(json_build_object('n', q.nombre, 'm', q.marca, 'r', q.codigo, 'u', q.unidad, 'c', i->'c')) from jsonb_array_elements(c.datos->'items') i join public.productos q on q.id::text = i->>'p')) order by c.creado_en desc)
      from public.fichas c where privado.compra_visible(c, p.titulo)), '[]'))
    from public.proveedor_enlaces e join public.fichas p on p.id = e.ficha_id and p.estado = 'activa' where e.enlace = p_enlace and e.activo $$;
create function public.confirmar_compra(p_enlace uuid, p_compra uuid, p_fecha date, p_nota text) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.fichas; veces integer; hoy date := (now() at time zone 'America/Bogota')::date;
begin
  select f.* into c from public.fichas f join public.proveedor_enlaces e on e.enlace = p_enlace and e.activo join public.fichas p on p.id = e.ficha_id and p.estado = 'activa'
   where f.id = p_compra and privado.compra_visible(f, p.titulo) for update of f;
  if not found then raise exception 'enlace_invalido' using errcode = 'P0001'; end if;
  if p_fecha is null or p_fecha not between hoy and hoy + 180 or char_length(coalesce(p_nota, '')) > 200 then raise exception 'fecha' using errcode = '23514'; end if;
  veces := coalesce((c.datos->'confirma'->>'veces')::integer, 0) + 1;
  if veces > 10 then raise exception 'muchos_cambios' using errcode = 'P0001'; end if;
  update public.fichas set fecha = p_fecha, datos = c.datos || jsonb_build_object('confirma', jsonb_build_object('fecha', p_fecha, 'nota', nullif(trim(coalesce(p_nota, '')), ''), 'en', now(), 'veces', veces)) where id = c.id;
  insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  return 'ok';
end $$;
revoke all on function privado.compra_visible(public.fichas, text), public.ver_proveedor(uuid), public.confirmar_compra(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function public.ver_proveedor(uuid), public.confirmar_compra(uuid, uuid, date, text) to anon, authenticated;
