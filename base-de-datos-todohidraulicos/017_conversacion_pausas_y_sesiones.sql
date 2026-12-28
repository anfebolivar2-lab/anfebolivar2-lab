-- Mensajes y pausas en la orden, control de calidad por otra persona, motivo de la cotización perdida,
-- precios por cliente y lista de dispositivos conectados. Solo agrega: no borra ni cambia datos.
-- Para deshacer: anule las fichas 'tarifa' y las actas 'mensaje' y 'pausa'; quite cotizaciones.motivo, mis_sesiones y cerrar_sesion;
-- y vuelva a crear acta (009), escribe_ficha y ve_ficha (015), permiso_ficha (015).
alter table public.actas drop constraint actas_tipo_check;
alter table public.actas
  add constraint actas_tipo_check check (tipo in ('recibe','entrega','revision','presion','calidad','seguridad','tiempo','externo','garantia','camino','llegada','informe','mensaje','pausa')),
  add constraint actas_mensaje check (tipo <> 'mensaje' or (char_length(trim(datos->>'texto')) between 1 and 1000) is true),
  add constraint actas_pausa check (tipo <> 'pausa' or (datos->>'motivo' in ('repuesto','cliente','taller','herramienta','personal','otro')) is true);
-- Una orden tiene una sola pausa abierta
create unique index actas_pausa_abierta on public.actas (orden_id) where tipo = 'pausa' and anulado_en is null and datos->>'fin' is null;

create or replace function privado.acta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.tipo = 'tiempo' then new.datos := jsonb_build_object('inicio', now(), 'nota', left(new.datos->>'nota', 200));
    elsif new.tipo = 'pausa' then new.datos := jsonb_build_object('inicio', now(), 'motivo', new.datos->>'motivo', 'nota', left(new.datos->>'nota', 200));
    elsif new.tipo = 'mensaje' then new.datos := jsonb_build_object('texto', trim(new.datos->>'texto'));
    elsif new.tipo = 'calidad' and privado.rol() = 'tecnico' and exists (select 1 from public.ordenes where id = new.orden_id and tecnico_id = auth.uid()) then
      raise exception 'otra_persona' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
  if new.anulado_en is not null then
    new.anulado_en := now(); new.datos := old.datos;
  elsif old.tipo in ('tiempo','pausa') and old.datos->>'fin' is null then new.datos := old.datos || jsonb_build_object('fin', now());
  elsif old.tipo = 'externo' and old.datos->>'volvio' is null then new.datos := old.datos || jsonb_build_object('volvio', now());
  else raise exception 'acta_cerrada' using errcode = 'P0001';
  end if;
  return new;
end $$;

alter table public.cotizaciones add column motivo text check (motivo in ('precio','demora','otro_taller','sin_dinero','no_responde','otro'));
grant update (motivo) on public.cotizaciones to authenticated;

-- Precio especial por cliente: lo pone la administración y lo ve quien vende
alter table public.fichas drop constraint fichas_tipo_check;
alter table public.fichas
  add constraint fichas_tipo_check check (tipo in ('proveedor','compra','herramienta','preventivo','contrato','turno','curso','espera','meta','compatible','caja',
    'torno','pieza','labor','plantilla','plano','kit','apartado','lote','porpagar','plan','credito','vehiculo','tarea','anticipo','dotacion','charla','accidente','jornada','tarifa')),
  add constraint fichas_tarifa check (tipo <> 'tarifa' or (jsonb_typeof(datos->'porcentaje') = 'number' and (datos->>'porcentaje')::numeric between 0.5 and 90) is true);
create or replace function privado.ve_ficha(t text, persona uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.escribe_ficha(t) or (t = 'tarifa' and privado.rol() = 'recepcion') or (privado.rol() is not null and (t in ('herramienta','compatible','plantilla','plano','kit','charla')
    or (t in ('turno','curso','torno','labor','tarea','anticipo','dotacion','accidente','jornada') and persona = auth.uid()))), false) $$;
create or replace function privado.permiso_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when t in ('proveedor','compra','herramienta','compatible','kit','apartado','lote','tarifa') then privado.puede('inventario')
    when t in ('preventivo','contrato','espera','torno','pieza','labor','plantilla','plano') then privado.puede('equipos')
    when t in ('porpagar','plan','credito') then privado.puede('dinero')
    when t in ('caja','vehiculo') then privado.puede('gastos') when t = 'meta' then privado.puede('cifras') else true end $$;

-- Cada persona ve solo sus propios dispositivos y puede cerrar los que no reconozca
create function public.mis_sesiones() returns table (id uuid, entro timestamptz, ultimo timestamptz, aparato text, actual boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at), left(s.user_agent, 300), s.id::text = (auth.jwt()->>'session_id')
  from auth.sessions s where s.user_id = auth.uid() and privado.rol() is not null and (s.not_after is null or s.not_after > now()) order by 3 desc limit 30 $$;
create function public.cerrar_sesion(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or privado.rol() is null then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from auth.sessions where id = p_id and user_id = auth.uid();
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.mis_sesiones(), public.cerrar_sesion(uuid) from public, anon;
grant execute on function public.mis_sesiones(), public.cerrar_sesion(uuid) to authenticated;
