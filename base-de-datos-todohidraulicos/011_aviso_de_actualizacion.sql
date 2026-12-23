-- Avisa a los celulares del equipo cuando se publica una versión nueva del panel.
-- Para deshacer:
--   select cron.unschedule('version'); drop function public.version_publicada(text); drop table privado.version_panel;
--   vuelva a crear public.tomar_avisos() como en 010; delete from privado.por_avisar where clase = 'actualizacion'; delete from privado.ultimo_aviso where clase = 'actualizacion';
--   alter table privado.por_avisar drop constraint por_avisar_clase_check, add constraint por_avisar_clase_check check (clase in ('visita','pendientes','informe'));

alter table privado.por_avisar drop constraint por_avisar_clase_check,
  add constraint por_avisar_clase_check check (clase in ('visita','pendientes','informe','actualizacion'));
create table privado.version_panel (uno boolean primary key default true check (uno), version text not null, en timestamptz not null default now());
alter table privado.version_panel enable row level security;

-- La primera vez solo guarda la versión; después, avisa una vez por cada versión distinta
create function public.version_publicada(p text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.version_panel (version) values (p) on conflict do nothing;
  if found then return; end if;
  update privado.version_panel set version = p, en = now() where version <> p;
  if found then insert into privado.por_avisar (clase) values ('actualizacion'); end if;
end $$;
revoke all on function public.version_publicada(text) from public, anon, authenticated;
grant execute on function public.version_publicada(text) to service_role;

-- Igual que en 010, y la actualización le llega a todo el equipo, técnicos incluidos
create or replace function public.tomar_avisos() returns json
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  with b as (delete from privado.por_avisar returning en, clase)
    select b.clase into c from b where b.en > now() - interval '1 hour' order by array_position(array['visita','pendientes','informe','actualizacion'], b.clase) limit 1;
  if c is null then return null; end if;
  insert into privado.ultimo_aviso (clase) values (c) on conflict (uno) do update set clase = excluded.clase;
  return (select coalesce(json_agg(s.destino), '[]') from public.suscripciones s join auth.users u on u.id = s.persona_id
    join privado.administradores a on a.correo = lower(u.email) and a.activo and (a.rol = 'administrador' or c = 'actualizacion' or (a.rol = 'recepcion' and c <> 'informe')));
end $$;

select cron.schedule('version', '*/10 * * * *', $$select net.http_post(url := 'https://wpmeaytoaelkgdtlgcfn.supabase.co/functions/v1/avisos?version', body := '{}'::jsonb)$$);
