-- El asistente anota lo que no supo, lo que pasó a una persona y lo delicado; y responde con lo que la empresa le enseña.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop function public.asistente_anota(text,text,text), public.asistente_historial(), public.asistente_resolver(bigint,text), public.saber_asistente(); La tabla nueva puede quedarse.
insert into privado.clases (tipo, quien, modulo, aviso) values ('sabeasistente','O','clientes',null), ('temadelicado','J',null,null);
create table privado.asistente_hizo (
  id bigint generated always as identity primary key,
  en timestamptz not null default now(),
  clase text not null check (clase in ('ia','preparada','aprendida','no_supo','delicada','persona')),
  pregunta text not null check (char_length(pregunta) between 1 and 300),
  motivo text check (char_length(motivo) <= 200),
  resuelta_en timestamptz,
  resuelta_por uuid references auth.users(id) on delete set null
);
create index asistente_hizo_en on privado.asistente_hizo (en);
create index asistente_hizo_por on privado.asistente_hizo (resuelta_por);
alter table privado.asistente_hizo enable row level security;
-- Se guarda sin teléfonos, cédulas ni correos. Tiene tope por persona y por día
create function public.asistente_anota(p_clase text, p_pregunta text, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare q text := left(trim(regexp_replace(regexp_replace(coalesce(p_pregunta, ''), '[^\s@]+@[^\s@]+', '[correo]', 'g'), '\+?\d([\s.-]?\d){6,}', '[número]', 'g')), 300); h text := 'nota-hizo-' || privado.chat_huella();
begin
  if p_clase is null or p_clase not in ('ia','preparada','aprendida','no_supo','delicada','persona') or q = '' then return; end if;
  if (select count(*) from privado.asistente_uso where huella = h and en > now() - interval '1 hour') >= 40 or (select count(*) from privado.asistente_hizo where en > now() - interval '1 day') >= 1500 then return; end if;
  insert into privado.asistente_uso (huella) values (h);
  insert into privado.asistente_hizo (clase, pregunta, motivo) values (p_clase, q, left(nullif(trim(coalesce(p_motivo, '')), ''), 200));
end $$;
create function public.asistente_historial() returns json
language sql stable security definer set search_path = '' as $$
  select case when privado.chat_atiende() then json_build_object(
    'faltan', coalesce((select json_agg(x) from (select max(h.id) id, h.clase, min(h.pregunta) pregunta, count(*) n, max(h.en) en from privado.asistente_hizo h where h.clase in ('no_supo','delicada') and h.resuelta_en is null and h.en > now() - interval '90 days' group by h.clase, trim(regexp_replace(lower(h.pregunta), '[^[:alnum:]]+', ' ', 'g')) order by count(*) desc, max(h.en) desc limit 60) x), '[]'),
    'ultimas', coalesce((select json_agg(x) from (select h.id, h.en, h.clase, h.pregunta, h.motivo from privado.asistente_hizo h order by h.id desc limit 150) x), '[]'),
    'cuentas', coalesce((select json_object_agg(x.clase, x.n) from (select clase, count(*) n from privado.asistente_hizo where en > now() - interval '30 days' group by 1) x), '{}')) end $$;
-- Con respuesta: el asistente la aprende. Sin respuesta: solo se quita de la lista
create function public.asistente_resolver(p_id bigint, p_respuesta text) returns void
language plpgsql security definer set search_path = '' as $$
declare h privado.asistente_hizo;
begin
  if not privado.chat_atiende() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into h from privado.asistente_hizo where id = p_id; if h.id is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if nullif(trim(coalesce(p_respuesta, '')), '') is not null then
    insert into public.fichas (tipo, titulo, datos) values ('sabeasistente', rpad(left(h.pregunta, 120), 2, '.'), jsonb_build_object('texto', left(trim(p_respuesta), 6000)));
  end if;
  update privado.asistente_hizo set resuelta_en = now(), resuelta_por = auth.uid() where resuelta_en is null and clase = h.clase and trim(regexp_replace(lower(pregunta), '[^[:alnum:]]+', ' ', 'g')) = trim(regexp_replace(lower(h.pregunta), '[^[:alnum:]]+', ' ', 'g'));
end $$;
-- Lo que se le enseña es público: el asistente se lo puede decir a cualquiera
create function public.saber_asistente() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('sabe', coalesce((select json_agg(json_build_object('t', f.titulo, 'x', left(f.datos->>'texto', 6000))) from (select * from public.fichas where tipo = 'sabeasistente' and estado = 'activa' order by creado_en desc limit 80) f), '[]'),
    'delicado', coalesce((select json_agg(f.titulo) from public.fichas f where f.tipo = 'temadelicado' and f.estado = 'activa'), '[]')) $$;
revoke all on function public.asistente_anota(text,text,text), public.asistente_historial(), public.asistente_resolver(bigint,text), public.saber_asistente() from public, anon, authenticated;
grant execute on function public.asistente_anota(text,text,text), public.saber_asistente() to anon, authenticated;
grant execute on function public.asistente_historial(), public.asistente_resolver(bigint,text) to authenticated;
select cron.schedule('limpiar_asistente', '50 8 * * 0', $$delete from privado.asistente_hizo where en < now() - interval '1 year'$$);
