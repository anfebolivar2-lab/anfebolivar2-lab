-- El administrador marca con el GPS dónde queda cada sede, y la página muestra ese punto en el mapa.
-- Sin punto marcado, la página sigue usando la dirección escrita. No borra ni cambia datos de otras tablas.
create table public.sedes (
  sede text primary key check (sede in ('neiva','sur')),
  latitud numeric(9,6) check (latitud between -5 and 14),
  longitud numeric(9,6) check (longitud between -82 and -66),
  precision_m integer check (precision_m between 0 and 100000),
  marcada_en timestamptz,
  marcada_por uuid references auth.users(id) on delete set null,
  check ((latitud is null) = (longitud is null))
);
create index sedes_marcada_por on public.sedes (marcada_por);
insert into public.sedes (sede) values ('neiva'), ('sur');
alter table public.sedes enable row level security;
revoke all on public.sedes from anon, authenticated;
grant select (sede, latitud, longitud, precision_m, marcada_en) on public.sedes to authenticated;
create policy sedes_ver on public.sedes for select to authenticated using ((select privado.rol()) is not null);

-- Lo único que ve la gente: el punto de cada sede
create function public.puntos_sedes() returns table (sede text, latitud numeric, longitud numeric)
language sql stable security definer set search_path = '' as $$
  select s.sede, s.latitud, s.longitud from public.sedes s where s.latitud is not null $$;
revoke all on function public.puntos_sedes() from public;
grant execute on function public.puntos_sedes() to anon, authenticated;

-- Solo administración. Sin latitud ni longitud, vuelve a la dirección escrita
create function privado.marcar_sede(p_sede text, p_latitud numeric, p_longitud numeric, p_precision integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.sedes set latitud = p_latitud, longitud = p_longitud, precision_m = p_precision, marcada_en = now(), marcada_por = (select auth.uid()) where sede = p_sede;
  if not found then raise exception 'no_existe' using errcode = 'P0001'; end if;
end $$;
create function public.marcar_sede(p_sede text, p_latitud numeric, p_longitud numeric, p_precision integer) returns void
language sql security invoker set search_path = '' as $$ select privado.marcar_sede(p_sede, p_latitud, p_longitud, p_precision) $$;
revoke all on function privado.marcar_sede(text, numeric, numeric, integer), public.marcar_sede(text, numeric, numeric, integer) from public, anon;
grant execute on function privado.marcar_sede(text, numeric, numeric, integer), public.marcar_sede(text, numeric, numeric, integer) to authenticated;
