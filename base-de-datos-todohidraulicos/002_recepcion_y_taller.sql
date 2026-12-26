-- Perfiles: administrador y recepción
alter table privado.administradores add column rol text not null default 'administrador' check (rol in ('administrador','recepcion'));

create function privado.rol() returns text
language sql stable security definer set search_path = '' as $$
  select a.rol from auth.users u
  join privado.administradores a on a.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
$$;
revoke all on function privado.rol() from public;
grant execute on function privado.rol() to authenticated;

create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(privado.rol() = 'administrador', false) $$;

create function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$ select privado.rol() is not null $$;
revoke all on function privado.es_equipo() from public;
grant execute on function privado.es_equipo() to authenticated;

create function public.mi_rol() returns text
language sql stable security invoker set search_path = '' as $$ select privado.rol() $$;
revoke all on function public.mi_rol() from public, anon;
grant execute on function public.mi_rol() to authenticated;

-- Las visitas y los bloqueos los maneja todo el equipo
alter policy visitas_ver on public.visitas using ((select privado.es_equipo()));
alter policy visitas_cambiar on public.visitas using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
alter policy bloqueos_ver on public.bloqueos using ((select privado.es_equipo()));
alter policy bloqueos_crear on public.bloqueos with check ((select privado.es_equipo()));
alter policy bloqueos_quitar on public.bloqueos using ((select privado.es_equipo()));

-- Visitas que recepción registra por teléfono (creada_por vacío = llegó por la página)
alter table public.visitas add column creada_por uuid default auth.uid() references auth.users(id) on delete set null;
create index visitas_creada_por on public.visitas (creada_por);
grant insert (fecha, hora, estado, nombre, telefono, correo, lugar, equipo, falla, autorizo_datos_en) on public.visitas to authenticated;
create policy visitas_registrar on public.visitas for insert to authenticated with check ((select privado.es_equipo()));

-- Órdenes: equipos que llegan al taller
create table public.ordenes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  entregada_en timestamptz,
  creada_por uuid default auth.uid() references auth.users(id) on delete set null,
  visita_id uuid references public.visitas(id) on delete set null,
  estado text not null default 'recibido' check (estado in ('recibido','diagnostico','reparacion','listo','entregado','anulado')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  telefono text not null check (char_length(telefono) <= 30 and char_length(regexp_replace(telefono, '\D', '', 'g')) between 7 and 15),
  correo text check (char_length(correo) <= 120 and correo ~ '^[^@\s]+@[^@\s]+$'),
  equipo text not null check (char_length(equipo) between 1 and 60),
  marca text check (char_length(marca) <= 80),
  serie text check (char_length(serie) <= 60),
  falla text not null check (char_length(falla) between 1 and 800),
  llegada text not null check (char_length(llegada) between 1 and 800),
  accesorios text check (char_length(accesorios) <= 300),
  nota text check (char_length(nota) <= 1000),
  autorizo_datos_en timestamptz not null
);
create index ordenes_estado on public.ordenes (estado);
create index ordenes_visita on public.ordenes (visita_id);
create index ordenes_creada_por on public.ordenes (creada_por);

create function privado.cambio_orden() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizada_en := now();
  if new.estado is distinct from old.estado then
    new.entregada_en := case when new.estado = 'entregado' then now() end;
  end if;
  return new;
end $$;
create trigger ordenes_cambio before update on public.ordenes for each row execute function privado.cambio_orden();

alter table public.ordenes enable row level security;
revoke all on public.ordenes from anon, authenticated;
grant select on public.ordenes to authenticated;
grant insert (visita_id, nombre, telefono, correo, equipo, marca, serie, falla, llegada, accesorios, autorizo_datos_en) on public.ordenes to authenticated;
grant update (estado, nota) on public.ordenes to authenticated;
create policy ordenes_ver on public.ordenes for select to authenticated using ((select privado.es_equipo()));
create policy ordenes_crear on public.ordenes for insert to authenticated with check ((select privado.es_equipo()));
create policy ordenes_cambiar on public.ordenes for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
