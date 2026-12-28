-- «Lo extrañamos»: un solo aviso al celular del cliente que dejó de venir y que prendió los avisos en su cuenta. Y el resumen de calificaciones de la página.
-- Para deshacer: select cron.unschedule('extranar'); drop function privado.extranar(), privado.ultima_vez(text), privado.clave_volver(text), public.clase_aviso(text), public.resumen_opiniones();
--   y vuelva a crear tomar_avisos_cliente (024). La tabla y las columnas nuevas pueden quedarse.

alter table privado.avisos_cliente add column extrano boolean not null default false;
alter table privado.por_avisar_cliente add column extrano boolean not null default false;
-- Una sola vez por cada ausencia: si vuelve y se vuelve a ir, cuenta como otra
create table privado.extranados (
  telefono text not null, ultima date not null, en timestamptz not null default now(),
  primary key (telefono, ultima)
);
alter table privado.extranados enable row level security;
revoke all on privado.extranados from public, anon, authenticated;

-- Último día que vino, compró o recibió una visita
create function privado.ultima_vez(p_tel text) returns date language sql stable security definer set search_path = '' as $$
  select (max(x.en) at time zone 'America/Bogota')::date from (
    select greatest(o.creada_en, o.entregada_en) en from public.ordenes o where privado.tel(o.telefono) = p_tel and o.estado <> 'anulado'
    union all select greatest(d.creado_en, d.entregado_en) from public.pedidos d where privado.tel(d.telefono) = p_tel and d.estado <> 'anulado'
    union all select m.creado_en from public.movimientos m where m.tipo = 'venta' and m.anulado_en is null and privado.tel(m.telefono) = p_tel
    union all select (v.fecha + time '12:00') at time zone 'America/Bogota' from public.visitas v where privado.tel(v.telefono) = p_tel and v.estado = 'terminada') x $$;

-- Así escribe el panel ese teléfono
create function privado.clave_volver(t text) returns text language sql immutable set search_path = '' as $$ select case when length(t) = 10 then '57' || t else t end $$;

-- No le escribe a quien tiene un equipo en el taller, una visita o un pedido por delante, o una queja sin responder
create function privado.extranar() returns integer
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; dias integer; n integer;
begin
  if privado.apagada('extrano') or to_char(h, 'MM-DD') in ('01-01','05-01','07-20','08-07','12-08','12-25') then return 0; end if;
  select case when f.datos->>'dias' ~ '^\d{2,3}$' then greatest(30, least(730, (f.datos->>'dias')::integer)) end into dias
    from public.fichas f where f.tipo = 'regla' and f.titulo = 'extrano_dias' and f.estado = 'activa' order by f.creado_en desc limit 1;
  dias := coalesce(dias, 90);
  with c as (
    select p.telefono, privado.ultima_vez(p.telefono) as ultima from public.portales p
     where p.activo and p.nombre is null and exists (select 1 from privado.avisos_cliente a where a.portal_id = p.id)
       and not exists (select 1 from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado not in ('entregado','anulado'))
       and not exists (select 1 from public.visitas v where privado.tel(v.telefono) = p.telefono and v.estado in ('solicitada','confirmada') and v.fecha >= h)
       and not exists (select 1 from public.pedidos d where privado.tel(d.telefono) = p.telefono and d.estado = 'pendiente')
       and not exists (select 1 from public.pqr q where privado.tel(q.telefono) = p.telefono and q.estado <> 'cerrada')
       and not exists (select 1 from public.fichas y where y.tipo = 'enviado' and y.titulo = 'volver:' || privado.clave_volver(p.telefono) and y.fecha > h - 120)
  ), e as (
    insert into privado.extranados (telefono, ultima) select distinct telefono, ultima from c where ultima <= h - dias
     order by ultima desc limit 200 on conflict do nothing returning telefono
  ), a as (
    insert into privado.por_avisar_cliente (telefono, extrano) select telefono, true from e returning telefono
  ), f as ( -- así el panel sabe que ya se le escribió y no vuelve a proponerlo
    insert into public.fichas (tipo, titulo, fecha, datos) select 'enviado', 'volver:' || privado.clave_volver(telefono), h, '{"auto": true}' from a returning 1
  ) select count(*) into n from f;
  if n > 0 then
    insert into public.fichas (tipo, titulo, fecha, datos) values ('bitacora', 'Tareas automáticas', h, jsonb_build_object('extranos', n));
    perform privado.avisar();
  end if;
  return n;
end $$;

-- Igual que antes, y además deja anotado en cada celular si el aviso es de «lo extrañamos». Ese solo le llega al dueño de la cuenta
create or replace function public.tomar_avisos_cliente() returns json
language plpgsql security definer set search_path = '' as $$
declare h text := to_char(now() at time zone 'America/Bogota', 'HH24:MI'); r json;
begin
  delete from privado.por_avisar_cliente where en < now() - interval '1 day';
  with b as (delete from privado.por_avisar_cliente x where not exists (select 1 from public.portal_cuentas c where c.telefono = x.telefono and c.datos ? 'desde' and c.datos ? 'hasta'
      and case when c.datos->>'desde' <= c.datos->>'hasta' then h >= c.datos->>'desde' and h < c.datos->>'hasta' else h >= c.datos->>'desde' or h < c.datos->>'hasta' end) returning x.telefono, x.extrano),
    t as (select b.telefono, bool_and(b.extrano) as solo from b group by b.telefono),
    d as (update privado.avisos_cliente a set extrano = t.solo from t join public.portales p on p.telefono = t.telefono and p.activo
           where a.portal_id = p.id and (not t.solo or p.nombre is null) returning a.destino)
    select coalesce(json_agg(d.destino), '[]') into r from d;
  return r;
end $$;

-- El celular pregunta de qué era su aviso. Solo contesta a quien sabe la dirección secreta de ese celular, y una sola vez
create function public.clase_aviso(p_destino text) returns text language sql security definer set search_path = '' as $$
  update privado.avisos_cliente set extrano = false where destino = p_destino and extrano returning 'extrano' $$;

-- Cuántas calificaciones hay de cada nota, de 5 a 1. Sin nombres ni comentarios
create function public.resumen_opiniones() returns json language sql stable security definer set search_path = '' as $$
  select json_build_array(count(*) filter (where estrellas = 5), count(*) filter (where estrellas = 4), count(*) filter (where estrellas = 3), count(*) filter (where estrellas = 2), count(*) filter (where estrellas = 1)) from public.calificaciones $$;

revoke all on function privado.ultima_vez(text), privado.clave_volver(text), privado.extranar(), public.clase_aviso(text), public.resumen_opiniones(), public.tomar_avisos_cliente() from public, anon, authenticated;
grant execute on function public.clase_aviso(text), public.resumen_opiniones() to anon, authenticated;
grant execute on function public.tomar_avisos_cliente() to service_role;
-- Martes y miércoles a las 10:00 a. m. de Colombia: en horario de oficina y sin caer en lunes festivo
select cron.schedule('extranar', '0 15 * * 2,3', 'select privado.extranar()');
