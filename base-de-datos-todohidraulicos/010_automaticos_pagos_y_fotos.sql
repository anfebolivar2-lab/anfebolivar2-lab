-- Tareas automáticas (respaldo, recordatorios e informe del mes), enlace de pago, número de factura y fotos de antes y después.
-- Para deshacer:
--   select cron.unschedule(jobname) from cron.job where jobname in ('respaldo','recordar','informe'); drop extension pg_cron;
--   drop function public.respaldos(), public.respaldo(bigint), public.donde_pagar(uuid), public.trabajos_publicados(), public.ultimo_aviso(), privado.respaldar(), privado.recordar(), privado.avisar_informe();
--   drop table privado.respaldos, privado.ultimo_aviso, public.antes_despues; alter table public.ordenes drop column factura; alter table privado.por_avisar drop column clase;

create extension if not exists pg_cron;

-- ---------- Copia automática de cada noche. Se guardan las últimas 15; no incluye fotos ni videos ----------
create table privado.respaldos (id bigint generated always as identity primary key, en timestamptz not null default now(), datos jsonb not null);
alter table privado.respaldos enable row level security;
create function privado.respaldar() returns void
language plpgsql security definer set search_path = '' as $$
declare t text; l jsonb; d jsonb := '{}';
begin
  foreach t in array array['public.visitas','public.bloqueos','public.ordenes','public.pagos','public.cotizaciones','public.productos','public.productos_precios','public.movimientos','public.pedidos','public.descuentos','public.gastos','public.recorridos','public.cuentas_pago','public.actas','public.fichas','public.calificaciones','public.cambios','public.portales','public.antes_despues','privado.administradores'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %s x', t) into l;
    d := d || jsonb_build_object(split_part(t, '.', 2), l);
  end loop;
  insert into privado.respaldos (datos) values (d);
  delete from privado.respaldos where id not in (select id from privado.respaldos order by id desc limit 15);
end $$;
create function public.respaldos() returns table (id bigint, en timestamptz, bytes bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.en, pg_column_size(r.datos)::bigint from privado.respaldos r where privado.es_admin() order by r.id desc $$;
create function public.respaldo(p_id bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select r.datos from privado.respaldos r where r.id = p_id and privado.es_admin() $$;

-- ---------- Avisos por clase. El aviso solo dice de qué se trata, sin datos de clientes ----------
alter table privado.por_avisar add column clase text not null default 'visita' check (clase in ('visita','pendientes','informe'));
create table privado.ultimo_aviso (uno boolean primary key default true check (uno), clase text not null);
alter table privado.ultimo_aviso enable row level security;
create or replace function public.tomar_avisos() returns json
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  with b as (delete from privado.por_avisar returning en, clase)
    select b.clase into c from b where b.en > now() - interval '1 hour' order by array_position(array['visita','pendientes','informe'], b.clase) limit 1;
  if c is null then return null; end if;
  insert into privado.ultimo_aviso (clase) values (c) on conflict (uno) do update set clase = excluded.clase;
  return (select coalesce(json_agg(s.destino), '[]') from public.suscripciones s join auth.users u on u.id = s.persona_id
    join privado.administradores a on a.correo = lower(u.email) and a.activo and (a.rol = 'administrador' or (a.rol = 'recepcion' and c <> 'informe')));
end $$;
create function public.ultimo_aviso() returns text
language sql stable security definer set search_path = '' as $$ select clase from privado.ultimo_aviso $$;
create function privado.recordar() returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date;
begin
  if exists (select 1 from public.visitas where estado = 'confirmada' and fecha = h + 1)
     or exists (select 1 from public.fichas where estado = 'activa' and ((tipo = 'preventivo' and fecha <= h + 3) or (tipo in ('contrato','curso') and hasta between h and h + 7) or (tipo = 'herramienta' and datos->>'tiene' is not null and hasta < h))) then
    insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  end if;
end $$;
create function privado.avisar_informe() returns void
language plpgsql security definer set search_path = '' as $$
begin insert into privado.por_avisar (clase) values ('informe'); perform privado.avisar(); end $$;
revoke all on function privado.respaldar(), privado.recordar(), privado.avisar_informe(), public.respaldos(), public.respaldo(bigint), public.ultimo_aviso() from public, anon, authenticated;
grant execute on function public.respaldos(), public.respaldo(bigint) to authenticated;
grant execute on function public.ultimo_aviso() to service_role;
-- Las horas van en UTC: 2:00 a. m., 7:30 a. m. de lunes a sábado y 8:00 a. m. del día 1, hora de Colombia
select cron.schedule('respaldo', '0 7 * * *', 'select privado.respaldar()');
select cron.schedule('recordar', '30 12 * * 1-6', 'select privado.recordar()');
select cron.schedule('informe', '0 13 1 * *', 'select privado.avisar_informe()');

-- ---------- Enlace de pago: solo direcciones de pasarelas conocidas ----------
alter table public.cuentas_pago drop constraint cuentas_pago_tipo_check, drop constraint cuentas_pago_numero_check;
alter table public.cuentas_pago
  add constraint cuentas_pago_tipo_check check (tipo in ('ahorros','corriente','nequi','daviplata','llave','otro','enlace')),
  add constraint cuentas_pago_numero_check check (case when tipo = 'enlace' then char_length(numero) <= 200 and numero ~ '^https://(checkout\.wompi\.co|checkout\.bold\.co|payco\.link|mpago\.li|link\.mercadopago\.com\.co)/[A-Za-z0-9/_?=&.%-]+$' else char_length(numero) between 3 and 60 end);
create function public.donde_pagar(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('banco', c.banco, 'tipo', c.tipo, 'numero', c.numero, 'titular', c.titular) order by c.tipo <> 'enlace', c.banco), '[]')
  from public.cuentas_pago c where c.activa and (exists (select 1 from public.portales p where p.id = p_enlace and p.activo) or exists (select 1 from public.cotizaciones q where q.enlace = p_enlace and q.estado in ('enviada','aceptada'))) $$;
revoke all on function public.donde_pagar(uuid) from public;
grant execute on function public.donde_pagar(uuid) to anon, authenticated;

-- ---------- Número de la factura electrónica hecha en la DIAN. El técnico no lo cambia ----------
alter table public.ordenes add column factura text check (char_length(factura) between 1 and 40);
grant update (factura) on public.ordenes to authenticated;
create or replace function privado.cambio_orden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if privado.rol() = 'tecnico' then
    if (new.valor, new.tecnico_id, new.prioridad, new.prometida, new.vence, new.ubicacion, new.factura) is distinct from (old.valor, old.tecnico_id, old.prioridad, old.prometida, old.vence, old.ubicacion, old.factura)
       or (new.estado is distinct from old.estado and (new.estado not in ('diagnostico','reparacion','listo') or old.estado in ('entregado','anulado'))) then
      raise exception 'sin_permiso' using errcode = '42501';
    end if;
  end if;
  if new.valor is distinct from old.valor and privado.pagado(new.id) > coalesce(new.valor, 0) then
    raise exception 'menor_que_pagos' using errcode = 'P0001';
  end if;
  if new.estado = 'anulado' and old.estado <> 'anulado' and privado.pagado(new.id) > 0 then
    raise exception 'tiene_pagos' using errcode = 'P0001';
  end if;
  new.actualizada_en := now();
  if new.estado is distinct from old.estado then
    new.entregada_en := case when new.estado = 'entregado' then now() end;
  end if;
  return new;
end $$;

-- ---------- Antes y después: fotos que administración decide mostrar en la página ----------
create table public.antes_despues (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 2 and 80),
  antes text not null check (antes ~ '^[0-9a-f-]{36}\.jpg$'),
  despues text not null check (despues ~ '^[0-9a-f-]{36}\.jpg$'),
  visible boolean not null default true,
  creado_en timestamptz not null default now()
);
alter table public.antes_despues enable row level security;
revoke all on public.antes_despues from anon, authenticated;
grant select, insert (titulo, antes, despues), update (titulo, visible) on public.antes_despues to authenticated;
create policy antes_ver on public.antes_despues for select to authenticated using ((select privado.es_admin()));
create policy antes_crear on public.antes_despues for insert to authenticated with check ((select privado.es_admin()));
create policy antes_cambiar on public.antes_despues for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create function public.trabajos_publicados() returns table (titulo text, antes text, despues text)
language sql stable security definer set search_path = '' as $$ select a.titulo, a.antes, a.despues from public.antes_despues a where a.visible order by a.creado_en desc limit 6 $$;
revoke all on function public.trabajos_publicados() from public;
grant execute on function public.trabajos_publicados() to anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('trabajos', 'trabajos', true, 2097152, array['image/jpeg']);
create policy trabajos_subir on storage.objects for insert to authenticated with check (bucket_id = 'trabajos' and (select privado.es_admin()) and name ~ '^[0-9a-f-]{36}\.jpg$');

-- La primera copia queda hecha desde ya
select privado.respaldar();
