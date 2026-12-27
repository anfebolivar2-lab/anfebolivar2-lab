-- Agentes de venta (ARM): el seguimiento que el servidor hace solo. No escribe por WhatsApp, no cambia cotizaciones ni borra nada.
-- Para deshacer: select cron.unschedule('seguir_ventas'); drop function privado.seguir_ventas(); drop table privado.seguidos;

-- A quién ya se le hizo: una sola vez por cotización y una por solicitud
create table privado.seguidos (clave text primary key check (char_length(clave) <= 80), en timestamptz not null default now());
alter table privado.seguidos enable row level security;
revoke all on privado.seguidos from public, anon, authenticated;

create function privado.seguir_ventas() returns json
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; s integer := 0; r integer := 0;
begin
  if privado.apagada('arm') or to_char(h, 'MM-DD') in ('01-01','05-01','07-20','08-07','12-08','12-25') then return json_build_object('seguimientos', 0, 'recordados', 0); end if;
  -- Cotización de tres días o más, todavía vigente y sin decidir. El aviso no lleva valores: solo dice que hay novedades en la cuenta
  with c as (
    select z.id, privado.tel(o.telefono) as telefono from public.cotizaciones z join public.ordenes o on o.id = z.orden_id
     where z.estado = 'enviada' and z.creada_en < now() - interval '3 days' and (z.creada_en at time zone 'America/Bogota')::date + z.dias >= h
       and o.estado not in ('entregado','anulado')
       and exists (select 1 from public.portales p join privado.avisos_cliente a on a.portal_id = p.id where p.telefono = privado.tel(o.telefono) and p.activo and p.ve_dinero)
       and not exists (select 1 from public.fichas y where y.tipo = 'enviado' and y.titulo = 'cotiza:' || z.id and y.fecha > h - 7)
     order by z.creada_en limit 200
  ), n as (
    insert into privado.seguidos (clave) select 'cotiza:' || id from c on conflict do nothing returning clave
  ), a as (
    insert into privado.por_avisar_cliente (telefono) select distinct c.telefono from c join n on n.clave = 'cotiza:' || c.id returning 1
  ), f as ( -- así el panel no propone el mismo mensaje por WhatsApp esa semana
    insert into public.fichas (tipo, titulo, fecha, datos) select 'enviado', clave, h, '{"auto": true}' from n returning 1
  ) select count(*) into s from f;
  -- Quien pidió algo hace más de dos horas y nadie le ha respondido
  with q as (
    select 'pqr:' || id as clave from public.pqr where estado = 'nueva' and creada_en between now() - interval '15 days' and now() - interval '2 hours'
       and clase in ('llamada','volumen','convenio','reserva','avisame','capacitacion','referido','credito','falla','recogida','video')
    union all select 'visita:' || id from public.visitas where estado = 'solicitada' and fecha >= h and creada_en < now() - interval '2 hours'
  ), n as (
    insert into privado.seguidos (clave) select clave from q on conflict do nothing returning 1
  ) select count(*) into r from n;
  if r > 0 then insert into privado.por_avisar (clase) values ('pendientes'); end if;
  if s + r > 0 then
    insert into public.fichas (tipo, titulo, fecha, datos) values ('bitacora', 'Agentes de venta', h, jsonb_strip_nulls(jsonb_build_object('seguimientos', nullif(s, 0), 'recordados', nullif(r, 0))));
    perform privado.avisar();
  end if;
  return json_build_object('seguimientos', s, 'recordados', r);
end $$;
revoke all on function privado.seguir_ventas() from public, anon, authenticated;
-- 9:00 a. m. y 3:00 p. m. de Colombia, de lunes a viernes
select cron.schedule('seguir_ventas', '0 14,20 * * 1-5', 'select privado.seguir_ventas()');
