-- Actas de órdenes y visitas, fichas de administración, enlaces del cliente, calificaciones,
-- historial de cambios, doble verificación, videos y avisos al celular.
-- Para deshacer (borra estos datos): quite los disparadores *_auditar y visitas_avisar, vuelva a crear privado.rol() como en 005 y luego
--   drop table public.actas, public.fichas, public.portales, public.calificaciones, public.cambios, public.suscripciones, privado.por_avisar, privado.llave_push cascade;
--   alter table public.cotizaciones drop column enlace, drop column respondida_en, drop column respondida_por;
create extension if not exists pg_net with schema extensions;

-- Doble verificación: quien la activa no tiene permisos hasta escribir el código
create or replace function privado.rol() returns text
language sql stable security definer set search_path = '' as $$
  select a.rol from auth.users u
  join privado.administradores a on a.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null and a.activo
    and (coalesce((select auth.jwt())->>'aal', 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'));
$$;

-- ---------- Actas: lo que se firma, se revisa o se mide en una orden o visita ----------
create table public.actas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('recibe','entrega','revision','presion','calidad','seguridad','tiempo','externo','garantia','camino','llegada','informe')),
  orden_id uuid references public.ordenes(id) on delete restrict,
  visita_id uuid references public.visitas(id) on delete restrict,
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 60000),
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null,
  anulado_en timestamptz,
  check ((orden_id is null) <> (visita_id is null)),
  constraint actas_firma check (tipo not in ('recibe','entrega') or (char_length(datos->>'nombre') between 2 and 120 and char_length(datos->>'trazo') between 12 and 50000 and datos->>'trazo' ~ '^M[ML0-9 .-]+$') is true)
);
create index actas_orden on public.actas (orden_id);
create index actas_visita on public.actas (visita_id);
create index actas_creado_por on public.actas (creado_por);
create function privado.acta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.tipo = 'tiempo' then new.datos := jsonb_build_object('inicio', now(), 'nota', left(new.datos->>'nota', 200)); end if;
    return new;
  end if;
  if old.anulado_en is not null then raise exception 'ya_anulado' using errcode = 'P0001'; end if;
  if new.anulado_en is not null then
    new.anulado_en := now(); new.datos := old.datos;
  elsif old.tipo = 'tiempo' and old.datos->>'fin' is null then new.datos := old.datos || jsonb_build_object('fin', now());
  elsif old.tipo = 'externo' and old.datos->>'volvio' is null then new.datos := old.datos || jsonb_build_object('volvio', now());
  else raise exception 'acta_cerrada' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function privado.acta() from public;
create trigger actas_control before insert or update on public.actas for each row execute function privado.acta();
alter table public.actas enable row level security;
revoke all on public.actas from anon, authenticated;
grant select, insert (tipo, orden_id, visita_id, datos), update (datos, anulado_en) on public.actas to authenticated;
-- La consulta a ordenes y visitas ya aplica el permiso de cada quien
create policy actas_ver on public.actas for select to authenticated using (
  (select privado.es_equipo()) or (tipo <> 'externo' and (exists (select 1 from public.ordenes o where o.id = orden_id) or exists (select 1 from public.visitas v where v.id = visita_id))));
create policy actas_crear on public.actas for insert to authenticated with check (
  (select privado.es_equipo()) or (tipo not in ('externo','garantia') and (exists (select 1 from public.ordenes o where o.id = orden_id) or exists (select 1 from public.visitas v where v.id = visita_id))));
create policy actas_cambiar on public.actas for update to authenticated
  using ((select privado.es_equipo()) or (creado_por = (select auth.uid()) and (select privado.rol()) is not null))
  with check ((select privado.es_equipo()) or (creado_por = (select auth.uid()) and (select privado.rol()) is not null));

-- ---------- Fichas: proveedores, compras, herramientas, mantenimientos, contratos, turnos, cursos, espera, metas y caja ----------
create table public.fichas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('proveedor','compra','herramienta','preventivo','contrato','turno','curso','espera','meta','compatible','caja')),
  titulo text not null check (char_length(titulo) between 2 and 120),
  persona_id uuid references auth.users(id) on delete set null,
  fecha date,
  hasta date,
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 8000),
  estado text not null default 'activa' check (estado in ('activa','cerrada','anulada')),
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null
);
create index fichas_tipo on public.fichas (tipo, fecha);
create index fichas_persona on public.fichas (persona_id);
create index fichas_creado_por on public.fichas (creado_por);
create function privado.escribe_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.rol() = 'administrador' or (privado.rol() = 'recepcion' and t in ('proveedor','compra','herramienta','preventivo','contrato','espera','compatible','caja')), false) $$;
create function privado.ve_ficha(t text, persona uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.escribe_ficha(t) or (privado.rol() is not null and (t in ('herramienta','compatible') or (t in ('turno','curso') and persona = auth.uid()))), false) $$;
revoke all on function privado.escribe_ficha(text), privado.ve_ficha(text, uuid) from public;
grant execute on function privado.escribe_ficha(text), privado.ve_ficha(text, uuid) to authenticated;
-- Una compra recibida entra sola al inventario y actualiza el costo
create function privado.ficha() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i jsonb;
begin
  if new.tipo <> 'compra' then return new; end if;
  if tg_op = 'INSERT' or new.datos is distinct from old.datos then
    if jsonb_typeof(new.datos->'items') is distinct from 'array' or jsonb_array_length(new.datos->'items') not between 1 and 30 then raise exception 'items' using errcode = '23514'; end if;
    for i in select * from jsonb_array_elements(new.datos->'items') loop
      if jsonb_typeof(i) <> 'object' or jsonb_typeof(i->'c') is distinct from 'number' or jsonb_typeof(i->'v') is distinct from 'number'
         or (i->>'c')::numeric not between 0.01 and 99999 or (i->>'c')::numeric <> round((i->>'c')::numeric, 2) or (i->>'v')::numeric not between 0 and 999999999
         or not exists (select 1 from public.productos where id::text = i->>'p') then raise exception 'items' using errcode = '23514'; end if;
    end loop;
  end if;
  if tg_op = 'INSERT' then
    if new.estado <> 'activa' then raise exception 'compra_cerrada' using errcode = 'P0001'; end if;
    return new;
  end if;
  if old.estado <> 'activa' then raise exception 'compra_cerrada' using errcode = 'P0001'; end if;
  if new.estado = 'cerrada' then
    insert into public.movimientos (producto_id, tipo, cantidad, nota)
      select (x->>'p')::uuid, 'entrada', (x->>'c')::numeric, left('Compra a ' || new.titulo, 200) from jsonb_array_elements(new.datos->'items') x order by x->>'p';
    insert into public.productos_precios (producto_id, costo)
      select distinct on (x->>'p') (x->>'p')::uuid, round((x->>'v')::numeric) from jsonb_array_elements(new.datos->'items') x where (x->>'v')::numeric > 0 order by x->>'p'
      on conflict (producto_id) do update set costo = excluded.costo;
  end if;
  return new;
end $$;
revoke all on function privado.ficha() from public;
create trigger fichas_control before insert or update on public.fichas for each row execute function privado.ficha();
alter table public.fichas enable row level security;
revoke all on public.fichas from anon, authenticated;
grant select, insert (tipo, titulo, persona_id, fecha, hasta, datos), update (titulo, persona_id, fecha, hasta, datos, estado) on public.fichas to authenticated;
create policy fichas_ver on public.fichas for select to authenticated using (privado.ve_ficha(tipo, persona_id));
create policy fichas_crear on public.fichas for insert to authenticated with check (privado.escribe_ficha(tipo));
create policy fichas_cambiar on public.fichas for update to authenticated using (privado.escribe_ficha(tipo)) with check (privado.escribe_ficha(tipo));

-- ---------- Historial de cambios: quién cambió qué. Solo lo lee administración y nadie lo puede editar ----------
create table public.cambios (
  id bigint generated always as identity primary key,
  en timestamptz not null default now(),
  quien uuid,
  tabla text not null,
  cual text,
  antes jsonb,
  despues jsonb
);
create index cambios_en on public.cambios (en);
create function privado.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end; n jsonb := to_jsonb(new); x jsonb; y jsonb;
begin
  select jsonb_object_agg(k.key, a->k.key), jsonb_object_agg(k.key, k.value) into x, y
    from jsonb_each(n) k where k.value is distinct from a->k.key and k.key not in ('actualizada_en','existencia','enlace','creado_en');
  if y is not null then
    insert into public.cambios (quien, tabla, cual, antes, despues)
      values (auth.uid(), tg_table_name, left(concat_ws(' · ', coalesce(n->>'numero', n->>'codigo'), coalesce(n->>'nombre', n->>'titulo', n->>'cliente', n->>'correo')), 200), x, y);
  end if;
  return null;
end $$;
revoke all on function privado.auditar() from public;
create trigger ordenes_auditar after update on public.ordenes for each row execute function privado.auditar();
create trigger visitas_auditar after update on public.visitas for each row execute function privado.auditar();
create trigger cotizaciones_auditar after update on public.cotizaciones for each row execute function privado.auditar();
create trigger pagos_auditar after update on public.pagos for each row execute function privado.auditar();
create trigger pedidos_auditar after update on public.pedidos for each row execute function privado.auditar();
create trigger productos_auditar after update on public.productos for each row execute function privado.auditar();
create trigger precios_auditar after update on public.productos_precios for each row execute function privado.auditar();
create trigger gastos_auditar after update on public.gastos for each row execute function privado.auditar();
create trigger cuentas_auditar after insert or update on public.cuentas_pago for each row execute function privado.auditar();
create trigger fichas_auditar after update on public.fichas for each row execute function privado.auditar();
create trigger empleados_auditar after insert or update on privado.administradores for each row execute function privado.auditar();
alter table public.cambios enable row level security;
revoke all on public.cambios from anon, authenticated;
grant select on public.cambios to authenticated;
create policy cambios_ver on public.cambios for select to authenticated using ((select privado.es_admin()));

-- ---------- Enlaces del cliente ----------
alter table public.cotizaciones add column enlace uuid not null default gen_random_uuid() unique, add column respondida_en timestamptz, add column respondida_por text check (char_length(respondida_por) <= 120);
create function public.ver_cotizacion(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('numero', c.numero, 'orden', o.numero, 'nombre', o.nombre, 'equipo', concat_ws(' ', o.equipo, o.marca, o.modelo), 'items', c.items, 'iva', c.iva, 'total', c.total, 'nota', c.nota,
    'estado', c.estado, 'creada', c.creada_en, 'hasta', (c.creada_en at time zone 'America/Bogota')::date + c.dias,
    'abierta', c.estado = 'enviada' and o.estado not in ('entregado','anulado') and (now() at time zone 'America/Bogota')::date <= (c.creada_en at time zone 'America/Bogota')::date + c.dias)
  from public.cotizaciones c join public.ordenes o on o.id = c.orden_id where c.enlace = p_enlace $$;
create function public.responder_cotizacion(p_enlace uuid, p_acepta boolean, p_nombre text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if p_acepta is null or char_length(trim(coalesce(p_nombre, ''))) not between 2 and 120 then raise exception 'datos_invalidos'; end if;
  perform 1 from public.cotizaciones where enlace = p_enlace for update;
  if (public.ver_cotizacion(p_enlace)->>'abierta')::boolean is not true then raise exception 'cotizacion_cerrada'; end if;
  update public.cotizaciones set estado = case when p_acepta then 'aceptada' else 'rechazada' end, respondida_en = now(), respondida_por = trim(p_nombre) where enlace = p_enlace;
  return public.ver_cotizacion(p_enlace);
end $$;

-- Portal del cliente: un enlace privado con todas sus máquinas
create table public.portales (
  id uuid primary key default gen_random_uuid(),
  telefono text not null unique check (telefono ~ '^\d{7,10}$'),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid() references auth.users(id) on delete set null
);
create index portales_creado_por on public.portales (creado_por);
alter table public.portales enable row level security;
revoke all on public.portales from anon, authenticated;
grant select, insert (telefono), update (activo) on public.portales to authenticated;
create policy portales_ver on public.portales for select to authenticated using ((select privado.es_equipo()));
create policy portales_crear on public.portales for insert to authenticated with check ((select privado.es_equipo()));
create policy portales_cambiar on public.portales for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
create function privado.tel(t text) returns text language sql immutable set search_path = '' as $$ select right(regexp_replace(coalesce(t, ''), '\D', '', 'g'), 10) $$;
revoke all on function privado.tel(text) from public;
create function public.mi_cuenta(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nombre', (select o.nombre from public.ordenes o where privado.tel(o.telefono) = p.telefono order by o.creada_en desc limit 1),
    'equipos', coalesce((select json_agg(json_build_object('orden', o.numero, 'equipo', o.equipo, 'marca', o.marca, 'modelo', o.modelo, 'serie', o.serie, 'estado', o.estado, 'recibida', o.creada_en, 'prometida', o.prometida,
        'entregada', o.entregada_en, 'solucion', o.solucion, 'valor', o.valor, 'pagado', (select coalesce(sum(g.valor), 0) from public.pagos g where g.orden_id = o.id and g.anulado_en is null),
        'cotizacion', (select c.enlace from public.cotizaciones c where c.orden_id = o.id and c.estado = 'enviada' order by c.numero desc limit 1)) order by o.creada_en desc)
      from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado'), '[]'),
    'visitas', coalesce((select json_agg(json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'hora', v.hora, 'equipo', v.equipo, 'estado', v.estado) order by v.fecha)
      from public.visitas v where privado.tel(v.telefono) = p.telefono and v.estado in ('solicitada','confirmada') and v.fecha >= (now() at time zone 'America/Bogota')::date), '[]'),
    'mantenimientos', coalesce((select json_agg(json_build_object('maquina', f.titulo, 'fecha', f.fecha) order by f.fecha)
      from public.fichas f where f.tipo = 'preventivo' and f.estado = 'activa' and privado.tel(f.datos->>'telefono') = p.telefono), '[]'))
  from public.portales p where p.id = p_enlace and p.activo $$;

-- El cliente ve, mueve o cancela su visita con el código y el teléfono
create function public.gestionar_visita(p_codigo text, p_telefono text, p_accion text default 'ver', p_fecha date default null, p_hora text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  cod text := upper(trim(left(coalesce(p_codigo, ''), 20)));
  n bigint := -1 - abs(hashtext(cod)::bigint);
  v public.visitas;
begin
  delete from privado.consultas where en < now() - interval '1 day';
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 20
     or (select count(*) from privado.consultas where numero = n and en > now() - interval '1 hour') >= 30 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, n);
  if char_length(privado.tel(p_telefono)) < 7 then return null; end if;
  select * into v from public.visitas where codigo = cod and privado.tel(telefono) = privado.tel(p_telefono) for update;
  if not found then return null; end if;
  if p_accion in ('cancelar','mover') then
    if v.estado not in ('solicitada','confirmada') or v.fecha <= hoy then raise exception 'visita_cerrada'; end if;
    if p_accion = 'cancelar' then update public.visitas set estado = 'cancelada' where id = v.id returning * into v;
    else
      if p_fecha is null or p_fecha <= hoy or p_fecha > hoy + 60 or extract(isodow from p_fecha) = 7 or p_hora is null or p_hora not in ('08:00','10:00','14:00','16:00')
         or (extract(isodow from p_fecha) = 6 and p_hora not in ('08:00','10:00')) then raise exception 'dia_no_disponible'; end if;
      if exists (select 1 from public.bloqueos b where b.fecha = p_fecha and (b.hora is null or b.hora = p_hora)) then raise exception 'hora_ocupada'; end if;
      begin
        update public.visitas set fecha = p_fecha, hora = p_hora, estado = 'solicitada' where id = v.id returning * into v;
      exception when unique_violation then raise exception 'hora_ocupada'; end;
      insert into privado.por_avisar default values; perform privado.avisar();
    end if;
  end if;
  return json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'hora', v.hora, 'estado', v.estado, 'equipo', v.equipo, 'abierta', v.estado in ('solicitada','confirmada') and v.fecha > hoy);
end $$;

-- ---------- Calificaciones. Solo salen en la página si el cliente lo autorizó y administración las aprueba ----------
create table public.calificaciones (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null unique references public.ordenes(id) on delete restrict,
  estrellas smallint not null check (estrellas between 1 and 5),
  comentario text check (char_length(comentario) <= 400),
  autoriza boolean not null default false,
  visible boolean not null default false,
  creado_en timestamptz not null default now(),
  check (not visible or autoriza)
);
alter table public.calificaciones enable row level security;
revoke all on public.calificaciones from anon, authenticated;
grant select, update (visible) on public.calificaciones to authenticated;
create policy calificaciones_ver on public.calificaciones for select to authenticated using ((select privado.es_equipo()));
create policy calificaciones_publicar on public.calificaciones for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create function public.calificar(p_numero bigint, p_telefono text, p_estrellas int, p_comentario text default null, p_autoriza boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare r json := public.consultar_orden(p_numero, p_telefono);
begin
  if r is null or r->>'estado' <> 'entregado' then return 'orden_no_entregada'; end if; -- sin error, para que el intento quede contado
  insert into public.calificaciones (orden_id, estrellas, comentario, autoriza)
    select o.id, p_estrellas, nullif(trim(left(p_comentario, 400)), ''), coalesce(p_autoriza, false) from public.ordenes o where o.numero = p_numero;
  return 'ok';
exception when unique_violation then return 'ya_califico'; when check_violation or not_null_violation then return 'datos_invalidos';
end $$;
create function public.opiniones() returns table (nombre text, estrellas smallint, comentario text, equipo text)
language sql stable security definer set search_path = '' as $$
  select split_part(o.nombre, ' ', 1), c.estrellas, c.comentario, o.equipo from public.calificaciones c join public.ordenes o on o.id = c.orden_id
   where c.visible and c.comentario is not null order by c.creado_en desc limit 9 $$;

-- ---------- Avisos al celular cuando entra una visita ----------
create table public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destino text not null unique check (char_length(destino) <= 1000 and destino ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  creado_en timestamptz not null default now()
);
create index suscripciones_persona on public.suscripciones (persona_id);
alter table public.suscripciones enable row level security;
revoke all on public.suscripciones from anon, authenticated;
grant select, insert (destino), delete on public.suscripciones to authenticated;
create policy suscripciones_ver on public.suscripciones for select to authenticated using (persona_id = (select auth.uid()));
create policy suscripciones_crear on public.suscripciones for insert to authenticated with check (persona_id = (select auth.uid()) and (select privado.es_equipo()));
create policy suscripciones_quitar on public.suscripciones for delete to authenticated using (persona_id = (select auth.uid()));
create table privado.por_avisar (id bigint generated always as identity primary key, en timestamptz not null default now());
create table privado.llave_push (uno boolean primary key default true check (uno), llave jsonb not null);
alter table privado.por_avisar enable row level security;
alter table privado.llave_push enable row level security;
-- Si el aviso falla, la visita se guarda igual
create function privado.avisar() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://wpmeaytoaelkgdtlgcfn.supabase.co/functions/v1/avisos', body := '{}'::jsonb);
exception when others then null;
end $$;
create function privado.visita_nueva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.creada_por is null then insert into privado.por_avisar default values; perform privado.avisar(); end if;
  return null;
end $$;
create trigger visitas_avisar after insert on public.visitas for each row execute function privado.visita_nueva();
revoke all on function privado.avisar(), privado.visita_nueva() from public;
-- Las usa solo la función del servidor que manda los avisos
create function public.tomar_avisos() returns json
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with b as (delete from privado.por_avisar returning en) select count(*) into n from b where en > now() - interval '1 hour';
  if n = 0 then return null; end if;
  return (select coalesce(json_agg(s.destino), '[]') from public.suscripciones s join auth.users u on u.id = s.persona_id
    join privado.administradores a on a.correo = lower(u.email) and a.activo and a.rol in ('administrador','recepcion'));
end $$;
create function public.llave_push(p jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p is not null then insert into privado.llave_push (llave) values (p) on conflict do nothing; end if;
  return (select llave from privado.llave_push);
end $$;
create function public.quitar_destino(p text) returns void
language sql security definer set search_path = '' as $$ delete from public.suscripciones where destino = p $$;
revoke all on function public.tomar_avisos(), public.llave_push(jsonb), public.quitar_destino(text) from public, anon, authenticated;
grant execute on function public.tomar_avisos(), public.llave_push(jsonb), public.quitar_destino(text) to service_role;

revoke all on function public.ver_cotizacion(uuid), public.responder_cotizacion(uuid,boolean,text), public.mi_cuenta(uuid), public.gestionar_visita(text,text,text,date,text), public.calificar(bigint,text,int,text,boolean), public.opiniones() from public;
grant execute on function public.ver_cotizacion(uuid), public.responder_cotizacion(uuid,boolean,text), public.mi_cuenta(uuid), public.gestionar_visita(text,text,text,date,text), public.calificar(bigint,text,int,text,boolean), public.opiniones() to anon, authenticated;

-- ---------- Videos cortos de la falla: hasta 25 MB, con el mismo permiso de las fotos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('videos', 'videos', false, 26214400, array['video/mp4','video/webm','video/quicktime']);
create policy videos_ver on storage.objects for select to authenticated using (bucket_id = 'videos' and exists (select 1 from public.ordenes o where o.id::text = (storage.foldername(name))[1]));
create policy videos_subir on storage.objects for insert to authenticated with check (bucket_id = 'videos' and exists (select 1 from public.ordenes o where o.id::text = (storage.foldername(name))[1]));
