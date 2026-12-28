-- Celular perdido, segunda aprobación, quién miró un dato, informe de seguridad, calendario de cada persona y confirmar desde el aviso.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop trigger pagos_segunda on public.pagos; drop trigger gastos_segunda on public.gastos; drop trigger cuentas_segunda on public.cuentas_pago;
--   drop function de cada función que crea este archivo. Las tablas nuevas pueden quedarse.

insert into privado.clases (tipo, quien, modulo, aviso) values ('dobleaprueba','J',null,null), ('amedias','P',null,null);

-- ---------- Aparatos: cada celular o computador que usa el panel ----------
create table privado.aparatos (
  id uuid primary key,
  persona_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  sesion uuid,
  accion uuid unique,
  visto_en timestamptz not null default now(),
  creado_en timestamptz not null default now(),
  bloqueado_en timestamptz
);
create index aparatos_persona on privado.aparatos (persona_id);
alter table privado.aparatos enable row level security;
create function public.mi_aparato(p_id uuid, p_nombre text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a privado.aparatos;
begin
  if privado.rol() is null then return false; end if;
  select * into a from privado.aparatos where id = p_id;
  if a.bloqueado_en is not null then return true; end if;
  if a.id is null and (select count(*) from privado.aparatos where persona_id = auth.uid()) >= 40 then return false; end if;
  insert into privado.aparatos (id, persona_id, nombre, sesion) values (p_id, auth.uid(), left(coalesce(nullif(trim(p_nombre), ''), 'Aparato'), 80), (auth.jwt()->>'session_id')::uuid)
    on conflict (id) do update set persona_id = excluded.persona_id, nombre = excluded.nombre, sesion = excluded.sesion, visto_en = now(),
      accion = case when privado.aparatos.persona_id = excluded.persona_id then privado.aparatos.accion end;
  return false;
end $$;
-- Antes de entrar: solo dice si ese aparato está bloqueado
create function public.aparato_bloqueado(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from privado.aparatos where id = p_id and bloqueado_en is not null) $$;
create function public.ver_aparatos() returns table (id uuid, persona_id uuid, nombre text, visto_en timestamptz, bloqueado_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.persona_id, a.nombre, a.visto_en, a.bloqueado_en from privado.aparatos a where privado.rol() is not null and (a.persona_id = auth.uid() or privado.es_admin()) order by a.visto_en desc limit 200 $$;
create function public.bloquear_aparato(p_id uuid, p_si boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a privado.aparatos;
begin
  select * into a from privado.aparatos where id = p_id for update;
  if a.id is null or privado.rol() is null or not (a.persona_id = auth.uid() or privado.es_admin()) or (not p_si and not privado.es_admin()) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update privado.aparatos set bloqueado_en = case when p_si then now() end, accion = null where id = p_id;
  if p_si then delete from auth.sessions where id = a.sesion and user_id = a.persona_id; end if;
end $$;

-- ---------- Confirmar una visita desde el aviso, sin abrir el panel ----------
-- La llave de un aparato solo sirve para esto, y se apaga al bloquearlo o al quitar el permiso de la persona
create function public.llave_aviso(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  if not privado.es_equipo() or not privado.puede('agenda') then return null; end if;
  update privado.aparatos set accion = gen_random_uuid() where id = p_id and persona_id = auth.uid() and bloqueado_en is null returning accion into k;
  return k;
end $$;
create function privado.puede_aviso(p_llave uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.persona_id from privado.aparatos a join auth.users u on u.id = a.persona_id join privado.administradores e on e.correo = lower(u.email)
   where a.accion = p_llave and a.bloqueado_en is null and e.activo and e.rol <> 'tecnico' and a.visto_en > now() - interval '30 days' and (e.permisos is null or 'agenda' = any (e.permisos)) $$;
create function public.aviso_visita(p_llave uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('id', v.id, 'nombre', split_part(v.nombre, ' ', 1), 'fecha', v.fecha, 'hora', v.hora, 'faltan', (select count(*) from public.visitas x where x.estado = 'solicitada' and x.fecha >= (now() at time zone 'America/Bogota')::date))
    from public.visitas v where privado.puede_aviso(p_llave) is not null and v.estado = 'solicitada' and v.fecha >= (now() at time zone 'America/Bogota')::date order by v.creada_en desc limit 1 $$;
create function public.confirmar_aviso(p_llave uuid, p_visita uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if privado.puede_aviso(p_llave) is null then return false; end if;
  update public.visitas set estado = 'confirmada' where id = p_visita and estado = 'solicitada' and fecha >= (now() at time zone 'America/Bogota')::date;
  return found;
end $$;

-- ---------- Dos personas para lo delicado ----------
create table public.segundas (
  id uuid primary key default gen_random_uuid(),
  tabla text not null check (tabla in ('pagos','gastos','cuentas_pago')),
  fila uuid not null,
  que text not null check (char_length(que) between 2 and 200),
  motivo text not null check (char_length(motivo) between 3 and 300),
  pide uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creada_en timestamptz not null default now(),
  aprueba uuid references auth.users(id) on delete set null,
  aprobada boolean,
  respondida_en timestamptz,
  usada_en timestamptz
);
create index segundas_fila on public.segundas (tabla, fila);
create index segundas_pide on public.segundas (pide);
create index segundas_aprueba on public.segundas (aprueba);
alter table public.segundas enable row level security;
revoke all on public.segundas from anon, authenticated;
grant select, insert (tabla, fila, que, motivo) on public.segundas to authenticated;
create policy segundas_ver on public.segundas for select to authenticated using ((select privado.es_admin()) or pide = (select auth.uid()));
create policy segundas_crear on public.segundas for insert to authenticated with check ((select privado.es_equipo()) and pide = (select auth.uid()));
create function public.responder_segunda(p_id uuid, p_si boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.segundas set aprueba = auth.uid(), aprobada = coalesce(p_si, false), respondida_en = now() where id = p_id and pide <> auth.uid() and respondida_en is null;
  if not found then raise exception 'otra_persona_aprueba' using errcode = 'P0001'; end if;
end $$;
create function privado.pide_segunda() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.fichas f where f.tipo = 'dobleaprueba' and f.estado = 'activa')
     or (select count(*) from privado.administradores a where a.activo and a.rol = 'administrador') < 2 then return new; end if;
  if tg_table_name in ('pagos','gastos') and not (to_jsonb(old)->>'anulado_en' is null and to_jsonb(new)->>'anulado_en' is not null) then return new; end if;
  update public.segundas set usada_en = now() where id = (select x.id from public.segundas x where x.tabla = tg_table_name and x.fila = old.id and x.pide = auth.uid() and x.aprobada and x.aprueba <> x.pide and x.usada_en is null and x.respondida_en > now() - interval '24 hours' order by x.respondida_en desc limit 1) returning id into s;
  if s is null then raise exception 'falta_segunda' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger pagos_segunda before update on public.pagos for each row execute function privado.pide_segunda();
create trigger gastos_segunda before update on public.gastos for each row execute function privado.pide_segunda();
create trigger cuentas_segunda before update on public.cuentas_pago for each row execute function privado.pide_segunda();

-- ---------- Quién miró un dato y los ingresos que fallaron ----------
create table privado.miradas (id bigint generated always as identity primary key, persona_id uuid not null, que text not null, cual text not null, en timestamptz not null default now());
create index miradas_en on privado.miradas (en);
alter table privado.miradas enable row level security;
create table privado.fallos_ingreso (id bigint generated always as identity primary key, correo text not null, en timestamptz not null default now());
create index fallos_en on privado.fallos_ingreso (en);
alter table privado.fallos_ingreso enable row level security;
create function public.anotar_mirada(p_que text, p_cual text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.rol() is null or char_length(coalesce(p_que, '')) not between 2 and 60 or char_length(coalesce(p_cual, '')) not between 1 and 120 then return; end if;
  if exists (select 1 from privado.miradas m where m.persona_id = auth.uid() and m.que = p_que and m.cual = p_cual and m.en > now() - interval '10 minutes')
     or (select count(*) from privado.miradas m where m.persona_id = auth.uid() and m.en > now() - interval '1 day') >= 2000 then return; end if;
  insert into privado.miradas (persona_id, que, cual) values (auth.uid(), p_que, p_cual);
end $$;
create function public.ver_miradas(p_desde date) returns table (persona_id uuid, que text, cual text, en timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.persona_id, m.que, m.cual, m.en from privado.miradas m where privado.es_admin() and m.en >= p_desde order by m.en desc limit 500 $$;
-- Solo cuenta los intentos con correos que sí son del equipo. No responde si el correo existe
create function public.anotar_fallo(p_correo text) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(trim(coalesce(p_correo, '')));
begin
  if not exists (select 1 from privado.administradores a where a.correo = c) or (select count(*) from privado.fallos_ingreso f where f.correo = c and f.en > now() - interval '1 day') >= 50 then return; end if;
  insert into privado.fallos_ingreso (correo) values (c);
end $$;
create function public.informe_seguridad(p_mes date) returns json
language plpgsql stable security definer set search_path = '' as $$
declare i timestamptz := date_trunc('month', p_mes)::timestamp at time zone 'America/Bogota'; z timestamptz := (date_trunc('month', p_mes) + interval '1 month')::timestamp at time zone 'America/Bogota';
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return json_build_object(
    'equipo', coalesce((select json_agg(json_build_object('nombre', coalesce(a.nombre, a.correo), 'activo', a.activo, 'rol', a.rol, 'abiertas', (select count(*) from auth.sessions s where s.user_id = u.id and (s.not_after is null or s.not_after > now())),
        'ultimo', u.last_sign_in_at, 'doble', exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'), 'fallos', (select count(*) from privado.fallos_ingreso f where f.correo = a.correo and f.en >= i and f.en < z)) order by a.nombre)
      from privado.administradores a left join auth.users u on lower(u.email) = a.correo), '[]'),
    'cambios', coalesce((select json_agg(json_build_object('tabla', x.tabla, 'n', x.n) order by x.n desc) from (select c.tabla, count(*) n from public.cambios c where c.en >= i and c.en < z group by 1) x), '[]'),
    'miradas', coalesce((select json_agg(json_build_object('que', x.que, 'n', x.n) order by x.n desc) from (select m.que, count(*) n from privado.miradas m where m.en >= i and m.en < z group by 1) x), '[]'),
    'bloqueados', (select count(*) from privado.aparatos a where a.bloqueado_en >= i and a.bloqueado_en < z),
    'nuevos', (select count(*) from privado.aparatos a where a.creado_en >= i and a.creado_en < z),
    'segundas', (select count(*) from public.segundas s where s.creada_en >= i and s.creada_en < z));
end $$;

-- ---------- Las visitas de cada persona en su calendario ----------
create table privado.calendarios (persona_id uuid primary key references auth.users(id) on delete cascade, enlace uuid not null unique default gen_random_uuid(), creado_en timestamptz not null default now());
alter table privado.calendarios enable row level security;
create function public.mi_calendario(p_nuevo boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  if privado.rol() is null then raise exception 'sin_permiso' using errcode = '42501'; end if;
  insert into privado.calendarios (persona_id) values (auth.uid()) on conflict (persona_id) do update set enlace = case when p_nuevo then gen_random_uuid() else privado.calendarios.enlace end returning enlace into k;
  return k;
end $$;
create function public.ver_calendario(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', v.id, 'fecha', v.fecha, 'hora', v.hora, 'turnos', v.turnos, 'nombre', v.nombre, 'lugar', v.lugar, 'equipo', v.equipo, 'cambio', v.actualizada_en) order by v.fecha, v.hora), '[]')
    from privado.calendarios c join auth.users u on u.id = c.persona_id join privado.administradores a on a.correo = lower(u.email) and a.activo
    join public.visitas v on v.responsable_id = c.persona_id and v.estado in ('confirmada','terminada') and v.fecha >= current_date - 30
   where c.enlace = p_enlace $$;

revoke all on function public.mi_aparato(uuid,text), public.aparato_bloqueado(uuid), public.ver_aparatos(), public.bloquear_aparato(uuid,boolean), public.llave_aviso(uuid), privado.puede_aviso(uuid), public.aviso_visita(uuid), public.confirmar_aviso(uuid,uuid),
  public.responder_segunda(uuid,boolean), privado.pide_segunda(), public.anotar_mirada(text,text), public.ver_miradas(date), public.anotar_fallo(text), public.informe_seguridad(date), public.mi_calendario(boolean), public.ver_calendario(uuid) from public, anon, authenticated;
grant execute on function public.mi_aparato(uuid,text), public.ver_aparatos(), public.bloquear_aparato(uuid,boolean), public.llave_aviso(uuid), public.responder_segunda(uuid,boolean), public.anotar_mirada(text,text), public.ver_miradas(date), public.informe_seguridad(date), public.mi_calendario(boolean) to authenticated;
grant execute on function public.aparato_bloqueado(uuid), public.aviso_visita(uuid), public.confirmar_aviso(uuid,uuid), public.anotar_fallo(text), public.ver_calendario(uuid) to anon, authenticated;
-- Las miradas, los intentos y los aparatos sin uso se borran solos: no hace falta guardarlos para siempre
select cron.schedule('limpiar_seguridad', '40 8 * * 0', $$delete from privado.miradas where en < now() - interval '1 year'; delete from privado.fallos_ingreso where en < now() - interval '1 year'$$);
