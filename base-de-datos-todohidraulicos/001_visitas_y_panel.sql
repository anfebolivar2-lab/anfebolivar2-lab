-- Copia de lo aplicado en el proyecto de Supabase «todohidraulicos» el 22/12/2026. No contiene datos ni claves privadas.
create schema privado;
revoke all on schema privado from public;

-- Correos autorizados para entrar al panel
create table privado.administradores (
  correo text primary key check (correo = lower(trim(correo))),
  creado_en timestamptz not null default now()
);
-- Intentos recientes, para frenar el abuso del formulario (guarda una huella, no la IP)
create table privado.intentos (
  huella text not null,
  en timestamptz not null default now()
);
create index intentos_en on privado.intentos (en);
create index intentos_huella on privado.intentos (huella, en);

create table public.visitas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default 'V-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  fecha date not null,
  hora text not null check (hora in ('08:00','10:00','14:00','16:00')),
  estado text not null default 'solicitada' check (estado in ('solicitada','confirmada','terminada','cancelada')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  telefono text not null check (char_length(telefono) <= 30 and char_length(regexp_replace(telefono, '\D', '', 'g')) between 7 and 15),
  correo text check (char_length(correo) <= 120 and correo ~ '^[^@\s]+@[^@\s]+$'),
  lugar text check (char_length(lugar) <= 160),
  latitud double precision check (latitud between -90 and 90),
  longitud double precision check (longitud between -180 and 180),
  precision_m integer check (precision_m >= 0),
  equipo text not null check (char_length(equipo) between 1 and 60),
  falla text not null check (char_length(falla) between 1 and 800),
  nota text check (char_length(nota) <= 1000),
  autorizo_datos_en timestamptz not null,
  check ((latitud is null) = (longitud is null)),
  check (lugar is not null or latitud is not null)
);
-- Una sola visita viva por día y hora
create unique index visitas_turno_unico on public.visitas (fecha, hora) where estado in ('solicitada','confirmada');
create index visitas_fecha on public.visitas (fecha);

create table public.bloqueos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  hora text check (hora in ('08:00','10:00','14:00','16:00')),
  motivo text check (char_length(motivo) <= 120),
  creado_en timestamptz not null default now()
);
create unique index bloqueos_unico on public.bloqueos (fecha, coalesce(hora, 'todo'));

create function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join privado.administradores a on a.correo = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function privado.es_admin() from public;
grant usage on schema privado to authenticated;
grant execute on function privado.es_admin() to authenticated;

create function public.soy_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select privado.es_admin() $$;
revoke all on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;

create function privado.marcar_cambio() returns trigger
language plpgsql set search_path = '' as $$
begin new.actualizada_en := now(); return new; end $$;
create trigger visitas_cambio before update on public.visitas
  for each row execute function privado.marcar_cambio();

alter table privado.administradores enable row level security;
alter table privado.intentos enable row level security;
alter table public.visitas enable row level security;
alter table public.bloqueos enable row level security;
revoke all on public.visitas, public.bloqueos from anon, authenticated;
grant select on public.visitas to authenticated;
grant update (fecha, hora, estado, nota) on public.visitas to authenticated;
grant select, delete on public.bloqueos to authenticated;
grant insert (fecha, hora, motivo) on public.bloqueos to authenticated;

create policy visitas_ver on public.visitas for select to authenticated using ((select privado.es_admin()));
create policy visitas_cambiar on public.visitas for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy bloqueos_ver on public.bloqueos for select to authenticated using ((select privado.es_admin()));
create policy bloqueos_crear on public.bloqueos for insert to authenticated with check ((select privado.es_admin()));
create policy bloqueos_quitar on public.bloqueos for delete to authenticated using ((select privado.es_admin()));

-- Público: solo día y hora ocupados, sin datos de clientes
create function public.horas_ocupadas() returns table (fecha date, hora text)
language sql stable security definer set search_path = '' as $$
  with hoy as (select (now() at time zone 'America/Bogota')::date d)
  select v.fecha, v.hora from public.visitas v, hoy
   where v.estado in ('solicitada','confirmada') and v.fecha between hoy.d and hoy.d + 60
  union
  select b.fecha, t.hora from public.bloqueos b, hoy, unnest(array['08:00','10:00','14:00','16:00']) t(hora)
   where (b.hora is null or b.hora = t.hora) and b.fecha between hoy.d and hoy.d + 60;
$$;
revoke all on function public.horas_ocupadas() from public;
grant execute on function public.horas_ocupadas() to anon, authenticated;

-- Público: pedir una visita. Devuelve el código de la solicitud
create function public.solicitar_visita(
  p_fecha date, p_hora text, p_nombre text, p_telefono text, p_equipo text, p_falla text, p_autorizo boolean,
  p_correo text default null, p_lugar text default null,
  p_latitud double precision default null, p_longitud double precision default null, p_precision integer default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex');
  tel text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  cod text;
begin
  if p_autorizo is not true then raise exception 'falta_autorizacion'; end if;
  if p_fecha is null or p_fecha <= hoy or p_fecha > hoy + 60 or extract(isodow from p_fecha) = 7
     or (extract(isodow from p_fecha) = 6 and p_hora not in ('08:00','10:00')) then
    raise exception 'dia_no_disponible';
  end if;
  delete from privado.intentos where en < now() - interval '1 day';
  if (select count(*) from privado.intentos where huella = marca and en > now() - interval '1 hour') >= 5
     or (select count(*) from privado.intentos where en > now() - interval '1 hour') >= 40
     or (select count(*) from public.visitas v where regexp_replace(v.telefono, '\D', '', 'g') = tel
          and v.estado in ('solicitada','confirmada') and v.fecha >= hoy) >= 3 then
    raise exception 'demasiadas_solicitudes';
  end if;
  if exists (select 1 from public.bloqueos b where b.fecha = p_fecha and (b.hora is null or b.hora = p_hora)) then
    raise exception 'hora_ocupada';
  end if;
  begin
    insert into public.visitas (fecha, hora, nombre, telefono, correo, lugar, latitud, longitud, precision_m, equipo, falla, autorizo_datos_en)
    values (p_fecha, p_hora, trim(p_nombre), trim(p_telefono), nullif(trim(p_correo), ''), nullif(trim(p_lugar), ''),
            p_latitud, p_longitud, p_precision, trim(p_equipo), trim(p_falla), now())
    returning codigo into cod;
  exception
    when unique_violation then raise exception 'hora_ocupada';
    when check_violation or not_null_violation then raise exception 'datos_invalidos';
  end;
  insert into privado.intentos (huella) values (marca);
  return cod;
end $$;
revoke all on function public.solicitar_visita(date,text,text,text,text,text,boolean,text,text,double precision,double precision,integer) from public;
grant execute on function public.solicitar_visita(date,text,text,text,text,text,boolean,text,text,double precision,double precision,integer) to anon, authenticated;
