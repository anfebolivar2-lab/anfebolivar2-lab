-- Listas nuevas del taller, empleados, ventas, compras y viajes; lecturas confirmadas; avisos sin nombre; visitas de la página; aprobación de compras grandes.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop trigger movimientos_a_orden on public.movimientos; drop function public.decir_sin_nombre(text,text,jsonb), public.contar_visita(text), public.visitas_de_pagina(); drop table privado.accesos (después de volver a crear privado.yo() de 012), public.lecturas, privado.animo_hecho, privado.visitas_pagina;
--   y vuelva a crear ficha_clase (028), enviar_solicitud (023) y novedades_pagina (020). Las clases pueden quedarse.

insert into privado.clases (tipo, quien, modulo, aviso) values
  ('medidasello', 'T', 'inventario', null), ('vidautil', 'T', 'equipos', 15), ('pidealmacen', 'T', null, 0), ('relevo', 'T', null, null), ('casotaller', 'T', 'equipos', null),
  ('segundaopinion', 'T', 'equipos', null), ('fabricada', 'T', 'equipos', null), ('probado', 'T', 'equipos', null), ('despacho', 'T', 'equipos', null), ('explicacion', 'T', 'equipos', null),
  ('bloquehidraulico', 'T', 'equipos', null), ('bodegaje', 'J', null, null), ('evacuacion', 'L', null, null), ('riesgoavisa', 'J', null, null), ('animo', 'J', null, null),
  ('cartelera', 'L', null, null), ('reglamento', 'L', null, null), ('cursocorto', 'L', null, null), ('llamado', 'E', null, null), ('directorio', 'L', null, null), ('desprendible', 'E', null, null),
  ('papelempleado', 'J', null, null), ('primerdia', 'O', null, null), ('retiro', 'J', null, null),
  ('cupon', 'O', null, 3), ('metavendedor', 'E', null, null), ('remision', 'O', null, null), ('domicilio', 'T', null, 0), ('googleresena', 'L', null, null),
  ('recuperado', 'L', 'inventario', null), ('temporada', 'O', 'inventario', null), ('tamborabierto', 'T', 'inventario', null), ('notaproducto', 'L', null, null), ('facturaprov', 'O', 'inventario', null),
  ('compraurgente', 'O', 'inventario', null), ('compraobra', 'O', 'inventario', null), ('limitecompra', 'J', null, null),
  ('presupuesto', 'J', null, null), ('tarifaemergencia', 'O', null, null), ('parqueoobra', 'T', null, null), ('revisacarro', 'T', null, null), ('bitacoraviaje', 'T', null, null), ('notagrafica', 'O', null, null),
  ('pidedescuento', 'M', null, null), ('presentacion', 'L', 'inventario', null), ('descontinuado', 'L', 'inventario', null), ('campopropio', 'L', null, null), ('campanaweb', 'O', null, null);

-- ---------- Quién leyó, respondió o presentó: cada persona escribe solo lo suyo y no lo puede cambiar ----------
create table public.lecturas (
  id uuid primary key default gen_random_uuid(),
  ficha_id uuid not null references public.fichas(id) on delete cascade,
  persona_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nota text check (char_length(nota) <= 500),
  puntos smallint check (puntos between 0 and 10),
  en timestamptz not null default now(),
  unique (ficha_id, persona_id)
);
create index lecturas_persona on public.lecturas (persona_id);
alter table public.lecturas enable row level security;
revoke all on public.lecturas from anon, authenticated;
grant select, insert (ficha_id, nota, puntos) on public.lecturas to authenticated;
create policy lecturas_ver on public.lecturas for select to authenticated using ((select privado.rol()) is not null and (persona_id = (select auth.uid()) or (select privado.rol()) = 'administrador'));
create policy lecturas_crear on public.lecturas for insert to authenticated with check (persona_id = (select auth.uid()) and (select privado.rol()) is not null
  and exists (select 1 from public.fichas f where f.id = ficha_id and f.estado = 'activa' and f.tipo in ('cartelera','reglamento','cursocorto','llamado')));

-- ---------- Avisos sin nombre: no se guarda quién los escribió ni la hora ----------
create table privado.animo_hecho (persona uuid not null references auth.users(id) on delete cascade, mes date not null, primary key (persona, mes));
alter table privado.animo_hecho enable row level security;
create function public.decir_sin_nombre(p_clase text, p_titulo text, p_datos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; jw text; js text;
begin
  if privado.rol() is null then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_clase is null or p_clase not in ('riesgoavisa','animo') or char_length(trim(coalesce(p_titulo, ''))) not between 2 and 120 or jsonb_typeof(p_datos) is distinct from 'object' or char_length(p_datos::text) > 1500 then raise exception 'datos_invalidos'; end if;
  if (select count(*) from public.fichas where tipo = p_clase and creado_en >= h) >= 60 then raise exception 'demasiadas_solicitudes'; end if;
  if p_clase = 'animo' then
    if coalesce(p_datos->>'nota5', '') !~ '^[1-5]$' then raise exception 'datos_invalidos'; end if;
    begin insert into privado.animo_hecho values (auth.uid(), date_trunc('month', h)::date); exception when unique_violation then raise exception 'ya_respondio'; end;
  end if;
  -- Se guarda como si lo escribiera el sistema: ni el renglón ni el historial saben quién fue
  jw := current_setting('request.jwt.claims', true); js := current_setting('request.jwt.claim.sub', true);
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
  insert into public.fichas (tipo, titulo, fecha, datos, creado_en, creado_por) values (p_clase, trim(p_titulo), case when p_clase = 'animo' then date_trunc('month', h)::date else h end, p_datos, date_trunc('month', h), null);
  perform set_config('request.jwt.claims', coalesce(jw, ''), true), set_config('request.jwt.claim.sub', coalesce(js, ''), true);
end $$;
revoke all on function public.decir_sin_nombre(text, text, jsonb) from public, anon;
grant execute on function public.decir_sin_nombre(text, text, jsonb) to authenticated;

-- ---------- Cuántas personas entran a la página: solo un número por día y por pantalla, sin datos de nadie ----------
create table privado.visitas_pagina (dia date not null, ruta text not null, veces integer not null default 0, primary key (dia, ruta));
alter table privado.visitas_pagina enable row level security;
create function public.contar_visita(p_ruta text) returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date;
begin
  if p_ruta is null or p_ruta !~ '^/[a-z0-9/-]{0,60}$' then return; end if;
  update privado.visitas_pagina set veces = veces + 1 where dia = h and ruta = p_ruta and veces < 1000000;
  if not found and (select count(*) from privado.visitas_pagina where dia = h) < 200 then
    insert into privado.visitas_pagina values (h, p_ruta, 1) on conflict (dia, ruta) do update set veces = privado.visitas_pagina.veces + 1;
  end if;
end $$;
create function public.visitas_de_pagina() returns table (dia date, ruta text, veces integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if privado.rol() is distinct from 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query select v.dia, v.ruta, v.veces from privado.visitas_pagina v where v.dia > (now() at time zone 'America/Bogota')::date - 60 order by v.dia desc, v.veces desc limit 5000;
end $$;
revoke all on function public.contar_visita(text), public.visitas_de_pagina() from public, anon, authenticated;
grant execute on function public.contar_visita(text) to anon, authenticated;
grant execute on function public.visitas_de_pagina() to authenticated;

-- ---------- «Avíseme cuando llegue» ----------
do $$
declare d text; n text;
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conname = 'pqr_clase_check';
  n := replace(d, '''reserva''::text', '''reserva''::text, ''avisame''::text, ''llegada''::text');
  if n = d then raise exception 'pqr_clase_check cambió: revise la migración'; end if;
  execute 'alter table public.pqr drop constraint pqr_clase_check'; execute 'alter table public.pqr add constraint pqr_clase_check ' || n;
  d := pg_get_functiondef('public.enviar_solicitud(text,text,text,text,text,jsonb,boolean)'::regprocedure);
  n := replace(d, '''maquina'',''reserva'')', '''maquina'',''reserva'',''avisame'',''llegada'')');
  if n = d then raise exception 'enviar_solicitud cambió: revise la migración'; end if;
  execute n;
  -- Horario especial: el aviso puede decir a qué hora abre y cierra ese día
  d := pg_get_functiondef('public.novedades_pagina()'::regprocedure);
  n := replace(d, '''texto'', x.datos->>''texto''', '''texto'', x.datos->>''texto'', ''abre'', x.datos->>''abre'', ''cierra'', x.datos->>''cierra'', ''dia'', x.datos->>''dia'', ''cerrado'', x.datos->''cerrado''');
  if n = d then raise exception 'novedades_pagina cambió: revise la migración'; end if;
  execute n;
  -- Compras grandes: solo administración las aprueba, y si cambian deben aprobarse otra vez
  d := pg_get_functiondef('privado.ficha_clase()'::regprocedure);
  n := replace(d, 'if new.tipo = ''avisoweb''', 'if new.tipo = ''ajuste'' and privado.rol() is distinct from ''administrador'' and ''soloconorden'' in (new.titulo, case when tg_op = ''UPDATE'' then old.titulo end) then raise exception ''sin_permiso'' using errcode = ''42501''; end if;
  if new.tipo = ''compra'' and privado.rol() is distinct from ''administrador'' then
    new.datos := new.datos - ''aprobada'';
    if tg_op = ''UPDATE'' then
      if old.datos ? ''aprobada'' and privado.total_compra(new.datos) <= privado.total_compra(old.datos) then new.datos := new.datos || jsonb_build_object(''aprobada'', old.datos->''aprobada''); end if;
      if new.estado = ''cerrada'' and old.estado = ''activa'' and not new.datos ? ''aprobada'' and privado.total_compra(new.datos) > (select min((l.datos->>''valor'')::numeric) from public.fichas l where l.tipo = ''limitecompra'' and l.estado = ''activa'' and l.datos->>''valor'' ~ ''^\d{1,12}$'') then raise exception ''falta_aprobar'' using errcode = ''42501''; end if;
    end if;
  end if;
  if new.tipo = ''avisoweb''');
  if n = d then raise exception 'ficha_clase cambió: revise la migración'; end if;
  execute n;
end $$;
create function privado.total_compra(d jsonb) returns numeric
language sql immutable set search_path = '' as $$ select coalesce(sum((i->>'c')::numeric * (i->>'v')::numeric), 0) from jsonb_array_elements(case when jsonb_typeof(d->'items') = 'array' then d->'items' else '[]' end) i $$;
revoke all on function privado.total_compra(jsonb) from public;

-- ---------- Fotos y papeles de una lista: privados, y solo los ve quien puede ver ese renglón ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('adjuntos', 'adjuntos', false, 5242880, array['image/jpeg','application/pdf']);
create policy adjuntos_ver on storage.objects for select to authenticated using (bucket_id = 'adjuntos' and exists (select 1 from public.fichas f where f.id::text = (storage.foldername(name))[1]));
create policy adjuntos_subir on storage.objects for insert to authenticated with check (bucket_id = 'adjuntos' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$'
  and exists (select 1 from public.fichas f where f.id::text = (storage.foldername(name))[1] and f.estado <> 'anulada' and (privado.escribe_ficha(f.tipo) or f.creado_por = (select auth.uid()))));

-- ---------- Acceso por horario y acceso que se vence solo. A «administrador» nunca se le cierra ----------
create table privado.accesos (
  correo text primary key references privado.administradores(correo) on update cascade on delete cascade,
  vence timestamptz,
  dias smallint[] check (dias <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(dias) between 1 and 7),
  desde time,
  hasta time,
  puesto_en timestamptz not null default now(),
  check ((dias is null) = (desde is null) and (desde is null) = (hasta is null) and (desde is null or desde < hasta))
);
alter table privado.accesos enable row level security;
create function privado.entra_ahora(p_correo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from privado.accesos x, (select now() at time zone 'America/Bogota' as h) t where x.correo = p_correo
    and (x.vence <= now() or (x.dias is not null and (not extract(isodow from t.h)::smallint = any (x.dias) or t.h::time < x.desde or t.h::time > x.hasta)))) $$;
create or replace function privado.yo() returns privado.administradores
language sql stable security definer set search_path = '' as $$
  select a from auth.users u
  join privado.administradores a on a.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null and a.activo
    and (coalesce((select auth.jwt())->>'aal', 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'))
    and (a.rol = 'administrador' or privado.entra_ahora(a.correo));
$$;
create function public.poner_acceso(p_correo text, p_vence timestamptz, p_dias smallint[], p_desde time, p_hasta time) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(trim(p_correo)); r text;
begin
  if privado.cargo() is distinct from 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select rol into r from privado.administradores where correo = c;
  if r is null then raise exception 'no_existe' using errcode = 'P0001'; end if;
  if r = 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  insert into privado.accesos (correo, vence, dias, desde, hasta) values (c, p_vence, p_dias, p_desde, p_hasta)
    on conflict (correo) do update set vence = excluded.vence, dias = excluded.dias, desde = excluded.desde, hasta = excluded.hasta, puesto_en = now();
  insert into public.cambios (quien, tabla, cual, antes, despues) values (auth.uid(), 'administradores', c, '{}', jsonb_strip_nulls(jsonb_build_object('acceso_vence', p_vence, 'acceso_dias', p_dias, 'acceso_desde', p_desde, 'acceso_hasta', p_hasta)));
end $$;
create function public.ver_accesos() returns table (correo text, vence timestamptz, dias smallint[], desde time, hasta time)
language plpgsql stable security definer set search_path = '' as $$
begin
  if privado.cargo() is distinct from 'administrador' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query select x.correo, x.vence, x.dias, x.desde, x.hasta from privado.accesos x;
end $$;
-- Para decirle a la persona por qué no entra, en vez de «sin permiso»
create function public.mi_horario() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('vence', x.vence, 'dias', x.dias, 'desde', x.desde, 'hasta', x.hasta) from auth.users u join privado.accesos x on x.correo = lower(u.email) where u.id = auth.uid() and not privado.entra_ahora(x.correo) $$;
revoke all on function privado.entra_ahora(text), public.poner_acceso(text, timestamptz, smallint[], time, time), public.ver_accesos(), public.mi_horario() from public, anon, authenticated;
grant execute on function public.poner_acceso(text, timestamptz, smallint[], time, time), public.ver_accesos(), public.mi_horario() to authenticated;

-- ---------- Autorizar salidas: si administración lo enciende, nada sale del inventario sin una orden ----------
create function privado.salida_con_orden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'salida' and new.orden_id is null and auth.uid() is not null and privado.rol() is distinct from 'administrador'
     and exists (select 1 from public.fichas where tipo = 'ajuste' and estado = 'activa' and titulo = 'soloconorden' and datos->'activa' = 'true'::jsonb) then raise exception 'falta_orden' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function privado.salida_con_orden() from public;
create trigger movimientos_a_orden before insert on public.movimientos for each row execute function privado.salida_con_orden();

-- ---------- El cliente ve por dónde viene el técnico: solo el día de la visita, después de «Voy en camino» y mientras comparte su recorrido ----------
create function public.seguir_visita(p_codigo text, p_telefono text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  cab json := nullif(current_setting('request.headers', true), '')::json;
  marca text := encode(extensions.digest(coalesce(cab->>'cf-connecting-ip', split_part(cab->>'x-forwarded-for', ',', 1), 'sin') || ':sigue', 'sha256'), 'hex');
  cod text := upper(trim(left(coalesce(p_codigo, ''), 20)));
  n bigint := -4294967296 - abs(hashtext(cod)::bigint);
  v public.visitas; a public.actas; u public.ubicaciones;
begin
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 90
     or (select count(*) from privado.consultas where numero = n and en > now() - interval '1 hour') >= 120 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, n);
  if char_length(privado.tel(p_telefono)) < 7 then return null; end if;
  select * into v from public.visitas where codigo = cod and privado.tel(telefono) = privado.tel(p_telefono);
  if not found then return null; end if;
  if v.fecha <> hoy or v.estado <> 'confirmada' or v.responsable_id is null then return json_build_object('va', false); end if;
  select * into a from public.actas where visita_id = v.id and tipo = 'camino' and anulado_en is null and (creado_en at time zone 'America/Bogota')::date = hoy order by creado_en desc limit 1;
  if not found then return json_build_object('va', false); end if;
  if exists (select 1 from public.actas where visita_id = v.id and tipo = 'llegada' and anulado_en is null) then return json_build_object('va', false, 'llego', true); end if;
  select p.* into u from public.ubicaciones p join public.recorridos r on r.id = p.recorrido_id where r.persona_id = v.responsable_id and r.fin is null and p.tomada_en > now() - interval '30 minutes' order by p.tomada_en desc limit 1;
  return json_build_object('va', true, 'salio', a.creado_en, 'minutos', a.datos->'minutos', 'latitud', round(u.latitud::numeric, 4), 'longitud', round(u.longitud::numeric, 4), 'en', u.tomada_en);
end $$;
revoke all on function public.seguir_visita(text, text) from public;
grant execute on function public.seguir_visita(text, text) to anon, authenticated;
