-- Avisos a gusto de cada persona, avisos anteriores, espacio usado y reporte de fallas de la aplicación con captura.
-- Solo agrega: quien ya recibe avisos los sigue recibiendo todos.
alter table public.suscripciones
  add column no_quiere text[] not null default '{}' check (no_quiere <@ array['visita','pendientes','informe','actualizacion']),
  add column callado_hasta timestamptz,
  add column de_noche boolean not null default true;
grant update (no_quiere, callado_hasta, de_noche) on public.suscripciones to authenticated;
create policy suscripciones_cambiar on public.suscripciones for update to authenticated
  using (persona_id = (select auth.uid())) with check (persona_id = (select auth.uid()));

-- Lo que se ha avisado: solo la clase y la hora, sin datos de clientes
create table public.avisos_enviados (
  id bigint generated always as identity primary key,
  clase text not null check (clase in ('visita','pendientes','informe','actualizacion')),
  en timestamptz not null default now()
);
create index avisos_enviados_en on public.avisos_enviados (en desc);
alter table public.avisos_enviados enable row level security;
revoke all on public.avisos_enviados from anon, authenticated;
grant select on public.avisos_enviados to authenticated;
-- La misma regla que decide a quién le llega cada aviso
create function privado.le_toca(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(c = 'actualizacion' and privado.rol() is not null
    or privado.rol() = 'administrador' and (c <> 'informe' or privado.puede('cifras')) and (c <> 'visita' or privado.puede('visitas'))
    or privado.rol() = 'recepcion' and c <> 'informe' and (c <> 'visita' or privado.puede('visitas')), false) $$;
revoke all on function privado.le_toca(text) from public;
grant execute on function privado.le_toca(text) to authenticated;
create policy avisos_enviados_ver on public.avisos_enviados for select to authenticated using (privado.le_toca(clase));

create or replace function public.tomar_avisos() returns json
language plpgsql security definer set search_path = '' as $$
declare c text; noche boolean := extract(hour from now() at time zone 'America/Bogota') not between 6 and 20;
begin
  with b as (delete from privado.por_avisar returning en, clase),
    u as (select distinct b.clase from b where b.en > now() - interval '1 hour'),
    g as (insert into public.avisos_enviados (clase) select u.clase from u returning clase)
    select g.clase into c from g order by array_position(array['visita','pendientes','informe','actualizacion'], g.clase) limit 1;
  if c is null then return null; end if;
  insert into privado.ultimo_aviso (clase) values (c) on conflict (uno) do update set clase = excluded.clase;
  return (select coalesce(json_agg(s.destino), '[]') from public.suscripciones s join auth.users u on u.id = s.persona_id
    join privado.administradores a on a.correo = lower(u.email) and a.activo
      and (c = 'actualizacion' or coalesce(a.nivel, privado.nivel(a.rol)) = 'administrador' or (coalesce(a.nivel, privado.nivel(a.rol)) = 'recepcion' and c <> 'informe'))
      and (a.permisos is null or c not in ('visita','informe') or case c when 'visita' then 'visitas' else 'cifras' end = any (a.permisos))
    where c <> all (s.no_quiere) and (s.callado_hasta is null or s.callado_hasta <= now()) and (s.de_noche or not noche));
end $$;

-- ---------- Espacio usado ----------
create function public.espacio_usado() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.todo() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return jsonb_build_object('base', pg_database_size(current_database()),
    'archivos', (select coalesce(jsonb_object_agg(x.bucket_id, jsonb_build_object('n', x.n, 'bytes', x.b)), '{}')
      from (select o.bucket_id, count(*) n, coalesce(sum((o.metadata->>'size')::bigint), 0) b from storage.objects o group by o.bucket_id) x));
end $$;
revoke all on function public.espacio_usado() from public, anon;
grant execute on function public.espacio_usado() to authenticated;

-- ---------- Reporte de una falla de la aplicación: la escribe cualquiera y la responde administración ----------
insert into privado.clases (tipo, quien, modulo, aviso) values ('fallaapp', 'M', null, null);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('fallas', 'fallas', false, 2097152, array['image/jpeg']);
create policy fallas_subir on storage.objects for insert to authenticated with check (bucket_id = 'fallas' and (select privado.rol()) is not null
  and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$'));
create policy fallas_ver on storage.objects for select to authenticated using (bucket_id = 'fallas'
  and ((select privado.es_admin()) or (storage.foldername(name))[1] = (select auth.uid())::text));

-- ---------- Archivar lo antiguo: sale de las listas, pero no se borra nada ----------
alter table public.ordenes add column archivada boolean not null default false;
grant update (archivada) on public.ordenes to authenticated;
create function privado.archivar_orden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.archivada is distinct from old.archivada and privado.rol() = 'tecnico' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  -- Lo que está en el taller nunca queda escondido
  if new.estado not in ('entregado','anulado') then new.archivada := false; end if;
  return new;
end $$;
revoke all on function privado.archivar_orden() from public;
create trigger ordenes_archivar before update of archivada, estado on public.ordenes for each row execute function privado.archivar_orden();
