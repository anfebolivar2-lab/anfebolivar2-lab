-- Portal del cliente: sus máquinas, obras, solicitudes, aprobación en dos pasos, avisos al celular y reporte del operador.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop function public.mi_portal(uuid), public.guardar_portal(uuid,text,text,jsonb,text), public.pedir_portal(uuid,text,text,text,jsonb,text[]), public.aprobar_portal(uuid,uuid,boolean),
--   public.avisarme(uuid,text,boolean), public.maquina_operador(text), public.reportar_operador(text,text,text,jsonb,text), public.revisar_codigo(uuid,text), public.tomar_avisos_cliente();
--   drop trigger ordenes_avisar_cliente on public.ordenes; drop trigger pqr_avisar_cliente on public.pqr; vuelva a crear responder_cotizacion (009). Las tablas nuevas pueden quedarse.

-- ---------- Quién puede aprobar y hasta cuánto ----------
alter table public.portales add column puede text not null default 'aprueba' check (puede in ('nada','revisa','aprueba')), add column tope numeric(12,0) check (tope > 0);
grant insert (puede, tope), update (puede, tope) on public.portales to authenticated;

create table public.portal_cuentas (
  telefono text primary key check (telefono ~ '^\d{7,10}$'),
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and char_length(datos::text) <= 6000),
  dos_pasos boolean not null default false,
  respuesta_horas smallint check (respuesta_horas between 1 and 240)
);
create table public.portal_maquinas (
  telefono text not null check (telefono ~ '^\d{7,10}$'),
  clave text not null check (char_length(clave) between 1 and 240),
  codigo text unique check (codigo ~ '^[0-9a-f]{16}$'),
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and char_length(datos::text) <= 8000),
  nota text check (char_length(nota) <= 2000),
  actualizada_en timestamptz not null default now(),
  primary key (telefono, clave)
);
-- Aparte para que la copia de cada noche no pese de más
create table public.portal_maquinas_foto (
  telefono text not null, clave text not null,
  imagen text not null check (char_length(imagen) between 100 and 90000 and imagen ~ '^/9j/[A-Za-z0-9+/]+=*$'),
  primary key (telefono, clave), foreign key (telefono, clave) references public.portal_maquinas on delete restrict
);
create table public.portal_aprobaciones (
  id bigint generated always as identity primary key,
  cotizacion_id uuid not null references public.cotizaciones(id) on delete restrict,
  portal_id uuid references public.portales(id) on delete set null,
  persona text not null check (char_length(persona) between 2 and 120),
  paso smallint not null check (paso in (1,2)),
  en timestamptz not null default now(),
  unique (cotizacion_id, paso)
);
create index portal_aprobaciones_portal on public.portal_aprobaciones (portal_id);
create table public.portal_revisiones (
  id bigint generated always as identity primary key,
  telefono text not null, clave text not null,
  nombre text not null check (char_length(nombre) between 2 and 80),
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and char_length(datos::text) <= 1500),
  en timestamptz not null default now(),
  foreign key (telefono, clave) references public.portal_maquinas on delete restrict
);
create index portal_revisiones_maquina on public.portal_revisiones (telefono, clave, en desc);

-- ---------- Las solicitudes del cliente entran al mismo buzón ----------
alter table public.pqr drop constraint pqr_clase_check;
alter table public.pqr add constraint pqr_clase_check check (clase in ('peticion','queja','reclamo','sugerencia','trabajo','llamada','pregunta','proveedor','convenio','volumen','capacitacion','maquina','reserva',
    'consulta','recogida','garantia','credito','referido','video','tecnico','traspaso','cierre','canje','cancelar','falla')),
  add column portal_id uuid references public.portales(id) on delete set null,
  add column clave text check (char_length(clave) <= 240);
create index pqr_portal on public.pqr (portal_id);
create table public.portal_fotos (
  id uuid primary key default gen_random_uuid(),
  pqr_id uuid not null references public.pqr(id) on delete restrict,
  imagen text not null check (char_length(imagen) between 100 and 260000 and imagen ~ '^/9j/[A-Za-z0-9+/]+=*$')
);
create index portal_fotos_pqr on public.portal_fotos (pqr_id);

do $$
declare t text;
begin
  foreach t in array array['portal_cuentas','portal_maquinas','portal_maquinas_foto','portal_aprobaciones','portal_revisiones','portal_fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['portal_cuentas','portal_maquinas','portal_aprobaciones','portal_revisiones'] loop
    execute format('create policy %I on public.%I for select to authenticated using ((select privado.es_equipo()) and (select privado.puede(''clientes'')))', t || '_ver', t);
  end loop;
end $$;
grant select on public.portal_cuentas, public.portal_aprobaciones, public.portal_revisiones, public.portal_fotos to authenticated;
-- El panel no puede leer la nota privada ni el código del operador
grant select (telefono, clave, datos, actualizada_en) on public.portal_maquinas to authenticated;
grant insert (telefono, respuesta_horas), update (respuesta_horas) on public.portal_cuentas to authenticated;
create policy portal_cuentas_crear on public.portal_cuentas for insert to authenticated with check ((select privado.es_equipo()) and (select privado.puede('clientes')));
create policy portal_cuentas_cambiar on public.portal_cuentas for update to authenticated using ((select privado.es_equipo()) and (select privado.puede('clientes'))) with check ((select privado.es_equipo()) and (select privado.puede('clientes')));
-- Los documentos de un crédito solo los abre quien maneja dinero
create policy portal_fotos_ver on public.portal_fotos for select to authenticated using (
  (select privado.es_equipo()) and exists (select 1 from public.pqr q where q.id = pqr_id and (q.clase <> 'credito' or (select privado.puede('dinero')))));

create table privado.avisos_cliente (
  destino text primary key check (char_length(destino) <= 1000 and destino ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  portal_id uuid not null references public.portales(id) on delete cascade,
  en timestamptz not null default now()
);
create index avisos_cliente_portal on privado.avisos_cliente (portal_id);
create table privado.por_avisar_cliente (id bigint generated always as identity primary key, telefono text not null, en timestamptz not null default now());
create table privado.secreto (uno boolean primary key default true check (uno), valor text not null);
alter table privado.avisos_cliente enable row level security;
alter table privado.por_avisar_cliente enable row level security;
alter table privado.secreto enable row level security;
revoke all on privado.avisos_cliente, privado.por_avisar_cliente, privado.secreto from public, anon, authenticated;
insert into privado.secreto (valor) values (encode(extensions.gen_random_bytes(32), 'hex'));

-- Programa de puntos y referidos: apagado hasta que la administración ponga la regla en Listas
insert into privado.clases (tipo, quien, modulo, aviso) values ('puntos', 'J', null, null);

-- ---------- Ayudas ----------
create function privado.clave_maquina(o public.ordenes) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(regexp_replace(lower(coalesce(o.serie, '')), '[^a-z0-9ñáéíóú]', '', 'g'), ''), regexp_replace(lower(concat_ws(' ', o.equipo, o.marca, o.modelo)), '[^a-z0-9ñáéíóú]', '', 'g')) $$;
-- Deja solo las respuestas esperadas, en texto, número o sí/no
create function privado.limpio(d jsonb, claves text[], largo integer default 200) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'string' then to_jsonb(left(trim(e.value #>> '{}'), largo)) else e.value end), '{}')
    from jsonb_each(case when jsonb_typeof(d) = 'object' then d else '{}'::jsonb end) e
   where e.key = any (claves) and jsonb_typeof(e.value) in ('string','number','boolean') and trim(e.value #>> '{}') <> '' $$;
create function privado.es_fecha(t text) returns boolean language plpgsql immutable set search_path = '' as $$
begin return t ~ '^\d{4}-\d{2}-\d{2}$' and t::date is not null; exception when others then return false; end $$;
create function privado.huella() returns text language sql stable set search_path = '' as $$
  select encode(extensions.digest(coalesce(x.c->>'cf-connecting-ip', split_part(x.c->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex') from (select nullif(current_setting('request.headers', true), '')::json as c) x $$;
create function privado.codigo_recoge(p_orden uuid) returns text language sql stable security definer set search_path = '' as $$
  select lpad(((('x' || substr(encode(extensions.hmac(p_orden::text, s.valor, 'sha256'), 'hex'), 1, 8))::bit(32)::bigint) % 1000000)::text, 6, '0') from privado.secreto s $$;
-- Trabajos que venían con una máquina comprada a otro cliente: solo los anteriores al traspaso
create function privado.heredadas(p_tel text) returns setof public.ordenes language sql stable security definer set search_path = '' as $$
  select o.* from public.ordenes o where o.estado <> 'anulado' and exists (select 1 from public.pqr q where q.clase = 'traspaso' and q.estado = 'cerrada' and q.datos->>'aprobado' = 'si'
    and privado.tel(q.datos->>'telefono') = p_tel and privado.tel(q.telefono) = privado.tel(o.telefono) and q.clave = privado.clave_maquina(o) and o.creada_en <= q.cerrada_en) $$;
create function privado.vendida(p_tel text, p_clave text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pqr q where q.clase = 'traspaso' and q.estado = 'cerrada' and q.datos->>'aprobado' = 'si' and privado.tel(q.telefono) = p_tel and q.clave = p_clave
    and not exists (select 1 from public.ordenes o where privado.tel(o.telefono) = p_tel and privado.clave_maquina(o) = p_clave and o.creada_en > q.cerrada_en)) $$;
create function privado.nombre_maquina(p_tel text, p_clave text) returns text language sql stable security definer set search_path = '' as $$
  select concat_ws(' ', x.equipo, x.marca, x.modelo) from (
    select o.equipo, o.marca, o.modelo, o.creada_en from public.ordenes o where privado.tel(o.telefono) = p_tel and o.estado <> 'anulado' and privado.clave_maquina(o) = p_clave
    union all select h.equipo, h.marca, h.modelo, h.creada_en from privado.heredadas(p_tel) h where privado.clave_maquina(h) = p_clave) x order by x.creada_en desc limit 1 $$;
create function privado.puntos(p_tel text) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('desde', r.fecha, 'cada', r.cada, 'vale', r.vale, 'referido', r.referido, 'saldo', greatest(0,
      (select coalesce(floor(sum(g.valor) / r.cada), 0) from public.pagos g join public.ordenes o on o.id = g.orden_id where privado.tel(o.telefono) = p_tel and g.anulado_en is null and (g.creado_en at time zone 'America/Bogota')::date >= r.fecha)
      - (select coalesce(sum((q.datos->>'puntos')::numeric), 0) from public.pqr q where q.clase = 'canje' and privado.tel(q.telefono) = p_tel and coalesce(q.datos->>'aprobado', '') <> 'no')))
  from (select f.fecha, (f.datos->>'cada')::numeric as cada, (f.datos->>'vale')::numeric as vale, f.datos->>'referido' as referido from public.fichas f
    where f.tipo = 'puntos' and f.estado = 'activa' and f.fecha is not null and jsonb_typeof(f.datos->'cada') = 'number' and jsonb_typeof(f.datos->'vale') = 'number' and (f.datos->>'cada')::numeric > 0 order by f.creado_en desc limit 1) r $$;
-- ¿La empresa puso reglas para aprobar? Entonces no sirve el enlace suelto de la cotización
create function privado.con_reglas(p_tel text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.portales p where p.telefono = p_tel and p.nombre is null and p.activo)
    and (exists (select 1 from public.portal_cuentas c where c.telefono = p_tel and c.dos_pasos)
      or exists (select 1 from public.portales p where p.telefono = p_tel and p.nombre is not null and p.activo and p.ve_dinero and (p.tope is not null or p.puede <> 'aprueba'))) $$;
revoke all on function privado.clave_maquina(public.ordenes), privado.limpio(jsonb,text[],integer), privado.es_fecha(text), privado.huella(), privado.codigo_recoge(uuid), privado.heredadas(text), privado.vendida(text,text),
  privado.nombre_maquina(text,text), privado.puntos(text), privado.con_reglas(text) from public;

-- ---------- Responder la cotización ----------
create function privado.responder(p_enlace uuid, p_acepta boolean, p_nombre text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if p_acepta is null or char_length(trim(coalesce(p_nombre, ''))) not between 2 and 120 then raise exception 'datos_invalidos'; end if;
  perform 1 from public.cotizaciones where enlace = p_enlace for update;
  if (public.ver_cotizacion(p_enlace)->>'abierta')::boolean is not true then raise exception 'cotizacion_cerrada'; end if;
  update public.cotizaciones set estado = case when p_acepta then 'aceptada' else 'rechazada' end, respondida_en = now(), respondida_por = trim(p_nombre) where enlace = p_enlace;
  return public.ver_cotizacion(p_enlace);
end $$;
revoke all on function privado.responder(uuid,boolean,text) from public;
create or replace function public.responder_cotizacion(p_enlace uuid, p_acepta boolean, p_nombre text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.cotizaciones c join public.ordenes o on o.id = c.orden_id where c.enlace = p_enlace and privado.con_reglas(privado.tel(o.telefono))) then raise exception 'desde_su_cuenta'; end if;
  return privado.responder(p_enlace, p_acepta, p_nombre);
end $$;
create function public.aprobar_portal(p_enlace uuid, p_cotizacion uuid, p_acepta boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare p public.portales; c public.cotizaciones; quien text; uno public.portal_aprobaciones; dos boolean; r json;
begin
  select * into p from public.portales where id = p_enlace and activo;
  if not found or not p.ve_dinero or p.puede = 'nada' or p_acepta is null then raise exception 'sin_permiso'; end if;
  select z.* into c from public.cotizaciones z join public.ordenes o on o.id = z.orden_id where z.enlace = p_cotizacion and privado.tel(o.telefono) = p.telefono for update of z;
  if not found or (public.ver_cotizacion(p_cotizacion)->>'abierta')::boolean is not true then raise exception 'cotizacion_cerrada'; end if;
  quien := coalesce(p.nombre, (select o.nombre from public.ordenes o where o.id = c.orden_id));
  if not p_acepta then perform privado.responder(p_cotizacion, false, quien); return json_build_object('paso', 0); end if;
  dos := coalesce((select x.dos_pasos from public.portal_cuentas x where x.telefono = p.telefono), false);
  if dos then
    select * into uno from public.portal_aprobaciones where cotizacion_id = c.id and paso = 1;
    if not found then
      insert into public.portal_aprobaciones (cotizacion_id, portal_id, persona, paso) values (c.id, p.id, quien, 1);
      insert into privado.por_avisar_cliente (telefono) select p.telefono where exists (select 1 from privado.avisos_cliente a join public.portales y on y.id = a.portal_id where y.telefono = p.telefono);
      if found then perform privado.avisar(); end if;
      return json_build_object('paso', 1);
    end if;
    if uno.portal_id = p.id then raise exception 'misma_persona'; end if;
  end if;
  if p.puede <> 'aprueba' then raise exception 'solo_revisa'; end if;
  if p.nombre is not null and p.tope < c.total then raise exception 'pasa_tope'; end if;
  perform privado.responder(p_cotizacion, true, quien);
  insert into public.portal_aprobaciones (cotizacion_id, portal_id, persona, paso) values (c.id, p.id, quien, 2);
  return json_build_object('paso', 2);
end $$;

-- ---------- Lo que ve el cliente, además de su cuenta ----------
create function public.mi_portal(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('principal', p.nombre is null, 'puede', p.puede, 'tope', p.tope, 'dos_pasos', coalesce(k.dos_pasos, false), 'respuesta_horas', k.respuesta_horas,
    'avisos', (select count(*) from privado.avisos_cliente a where a.portal_id = p.id),
    'ajustes', case when p.ve_dinero then coalesce(k.datos, '{}') else coalesce(k.datos, '{}') - 'factnombre' - 'factnit' - 'factcorreo' - 'factdir' - 'presupuesto' end,
    'maquinas', coalesce((select json_agg(json_build_object('clave', m.clave, 'codigo', m.codigo, 'datos', m.datos, 'nota', m.nota, 'foto', f.imagen)) from public.portal_maquinas m left join public.portal_maquinas_foto f using (telefono, clave) where m.telefono = p.telefono), '[]'),
    'vendidas', coalesce((select json_agg(distinct q.clave) from public.pqr q where q.clase = 'traspaso' and privado.tel(q.telefono) = p.telefono and privado.vendida(p.telefono, q.clave)), '[]'),
    'heredadas', coalesce((select json_agg(json_build_object('orden', h.numero, 'equipo', h.equipo, 'marca', h.marca, 'modelo', h.modelo, 'serie', h.serie, 'estado', h.estado, 'recibida', h.creada_en, 'entregada', h.entregada_en, 'falla', h.falla, 'solucion', h.solucion) order by h.creada_en desc) from privado.heredadas(p.telefono) h), '[]'),
    'codigos', case when p.ve_dinero then coalesce((select json_object_agg(o.numero, privado.codigo_recoge(o.id)) from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado = 'listo'), '{}') else '{}' end,
    'solicitudes', coalesce((select json_agg(json_build_object('numero', q.numero, 'clase', q.clase, 'orden', q.orden, 'clave', q.clave, 'mensaje', q.mensaje, 'estado', q.estado, 'respuesta', q.respuesta, 'datos', q.datos, 'creada', q.creada_en, 'respondida', q.cerrada_en, 'persona', q.nombre) order by q.numero desc)
      from (select * from public.pqr z where z.portal_id in (select y.id from public.portales y where y.telefono = p.telefono) and (p.ve_dinero or z.clase not in ('credito','canje','cancelar','traspaso','cierre','referido')) order by z.numero desc limit 60) q), '[]'),
    'revisiones', coalesce((select json_agg(json_build_object('clave', r.clave, 'nombre', r.nombre, 'datos', r.datos, 'en', r.en) order by r.en desc) from (select * from public.portal_revisiones z where z.telefono = p.telefono order by z.en desc limit 80) r), '[]'),
    'compras', case when p.ve_dinero then coalesce((select json_agg(json_build_object('numero', d.numero, 'fecha', d.fecha, 'estado', d.estado, 'total', d.total) order by d.numero desc) from (select * from public.pedidos z where privado.tel(z.telefono) = p.telefono order by z.numero desc limit 40) d), '[]') else '[]' end,
    'facturas', case when p.ve_dinero then coalesce((select json_agg(json_build_object('orden', o.numero, 'factura', o.factura, 'valor', o.valor, 'fecha', coalesce(o.entregada_en, o.creada_en)) order by o.numero) from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado' and o.factura is not null), '[]') else '[]' end,
    'aprobaciones', case when p.ve_dinero then coalesce((select json_agg(json_build_object('orden', o.numero, 'cotizacion', c.numero, 'enlace', c.enlace, 'estado', c.estado, 'total', c.total, 'por', c.respondida_por, 'en', c.respondida_en,
          'pasos', coalesce((select json_agg(json_build_object('paso', a.paso, 'persona', a.persona, 'en', a.en, 'yo', a.portal_id = p.id) order by a.paso) from public.portal_aprobaciones a where a.cotizacion_id = c.id), '[]')) order by c.numero desc)
        from public.cotizaciones c join public.ordenes o on o.id = c.orden_id where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado' and c.estado in ('enviada','aceptada')), '[]') else '[]' end,
    'por_calificar', coalesce((select json_agg(json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'equipo', v.equipo) order by v.fecha desc) from public.visitas v where privado.tel(v.telefono) = p.telefono and v.estado = 'terminada' and v.fecha > (now() at time zone 'America/Bogota')::date - 90
      and not exists (select 1 from public.pqr q where q.clase = 'tecnico' and q.datos->>'visita' = v.codigo)), '[]'),
    'puntos', case when p.ve_dinero then privado.puntos(p.telefono) end)
  from public.portales p left join public.portal_cuentas k on k.telefono = p.telefono where p.id = p_enlace and p.activo $$;

-- ---------- Lo que el cliente anota: la máquina, la foto, la nota privada, la cuenta y el código del operador ----------
create function public.guardar_portal(p_enlace uuid, p_que text, p_clave text, p_datos jsonb, p_texto text) returns json
language plpgsql security definer set search_path = '' as $$
declare p public.portales; m public.portal_maquinas; n jsonb; hoy text := (now() at time zone 'America/Bogota')::date::text; l jsonb; antes numeric; h numeric;
begin
  select * into p from public.portales where id = p_enlace and activo;
  if not found then raise exception 'sin_permiso'; end if;
  if p_que = 'cuenta' then
    if not p.ve_dinero then raise exception 'sin_permiso'; end if;
    n := privado.limpio(p_datos, array['avisar','desde','hasta','factnombre','factnit','factcorreo','factdir','presupuesto']);
    if coalesce(n->>'avisar', 'whatsapp') not in ('whatsapp','llamada','correo') or coalesce(n->>'desde', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(n->>'hasta', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$'
       or (n ? 'desde') <> (n ? 'hasta') or (n ? 'presupuesto' and (jsonb_typeof(n->'presupuesto') = 'number' and (n->>'presupuesto')::numeric between 0 and 99999999999) is not true)
       or coalesce(n->>'factcorreo', 'a@b.co') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or coalesce(n->>'factnit', '1') !~ '^[\d.-]{1,20}$' then raise exception 'datos_invalidos'; end if;
    if jsonb_typeof(p_datos->'obras') = 'array' then
      select coalesce(jsonb_agg(x.o order by x.i), '[]') into l from (select left(trim(e.value), 80) o, min(e.ordinality) i from jsonb_array_elements_text(p_datos->'obras') with ordinality e where char_length(trim(e.value)) >= 2 group by 1 order by 2 limit 40) x;
      n := n || jsonb_build_object('obras', l);
    end if;
    insert into public.portal_cuentas (telefono, datos) values (p.telefono, n) on conflict (telefono) do update set datos = excluded.datos;
    if p.nombre is null and jsonb_typeof(p_datos->'dos_pasos') = 'boolean' then
      if (p_datos->>'dos_pasos')::boolean and not exists (select 1 from public.portales y where y.telefono = p.telefono and y.nombre is not null and y.activo and y.ve_dinero and y.puede <> 'nada') then raise exception 'falta_persona'; end if;
      update public.portal_cuentas set dos_pasos = (p_datos->>'dos_pasos')::boolean where telefono = p.telefono;
    end if;
    return public.mi_portal(p_enlace);
  end if;
  if privado.nombre_maquina(p.telefono, p_clave) is null then raise exception 'maquina_ajena'; end if;
  insert into public.portal_maquinas (telefono, clave) values (p.telefono, p_clave) on conflict do nothing;
  select * into m from public.portal_maquinas where telefono = p.telefono and clave = p_clave for update;
  if p_que = 'nota' then update public.portal_maquinas set nota = nullif(trim(left(p_texto, 2000)), ''), actualizada_en = now() where telefono = p.telefono and clave = p_clave;
  elsif p_que = 'foto' then
    begin insert into public.portal_maquinas_foto (telefono, clave, imagen) values (p.telefono, p_clave, p_texto) on conflict (telefono, clave) do update set imagen = excluded.imagen;
    exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
  elsif p_que = 'codigo' then update public.portal_maquinas set codigo = encode(extensions.gen_random_bytes(8), 'hex'), actualizada_en = now() where telefono = p.telefono and clave = p_clave;
  elsif p_que = 'sincodigo' then update public.portal_maquinas set codigo = null, actualizada_en = now() where telefono = p.telefono and clave = p_clave;
  elsif p_que = 'maquina' then
    -- Lo que se deja vacío se quita; el historial de horas y de obras se conserva
    n := (m.datos - 'apodo' - 'uso' - 'cada' - 'ultimo' - 'manual') || privado.limpio(p_datos, array['apodo','uso','cada','ultimo','manual'], 300);
    if coalesce(n->>'uso', 'trabajando') not in ('trabajando','parada') or char_length(coalesce(n->>'apodo', '')) > 60 or coalesce(n->>'manual', 'https://a.co') !~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/\S*)?$'
       or (n ? 'cada' and (jsonb_typeof(n->'cada') = 'number' and (n->>'cada')::numeric between 1 and 20000) is not true) or (n ? 'ultimo' and (jsonb_typeof(n->'ultimo') = 'number' and (n->>'ultimo')::numeric between 0 and 999999) is not true) then raise exception 'datos_invalidos'; end if;
    if jsonb_typeof(p_datos->'horas') = 'number' then
      h := (p_datos->>'horas')::numeric; l := coalesce(n->'lecturas', '[]'); antes := (l->-1->>'h')::numeric;
      if h not between 0 and 999999 then raise exception 'datos_invalidos'; end if;
      if p_datos->>'otro' = 'true' then l := '[]'; n := n - 'ultimo';
      elsif l->-1->>'f' = hoy then l := l - (-1); antes := (l->-1->>'h')::numeric; end if;
      if p_datos->>'otro' is distinct from 'true' and h < antes then raise exception 'horas_menores'; end if;
      l := l || jsonb_build_object('h', h, 'f', hoy);
      n := n || jsonb_build_object('lecturas', (select jsonb_agg(e.value order by e.ordinality) from jsonb_array_elements(l) with ordinality e where e.ordinality > jsonb_array_length(l) - 24));
    end if;
    if char_length(trim(coalesce(p_datos->>'obra', ''))) between 2 and 80 and trim(p_datos->>'obra') is distinct from (n->'lugares'->-1->>'obra') then
      l := coalesce(n->'lugares', '[]') || jsonb_build_object('obra', trim(p_datos->>'obra'), 'desde', case when privado.es_fecha(p_datos->>'desde') and p_datos->>'desde' <= hoy then p_datos->>'desde' else hoy end);
      n := n || jsonb_build_object('lugares', (select jsonb_agg(e.value order by e.ordinality) from jsonb_array_elements(l) with ordinality e where e.ordinality > jsonb_array_length(l) - 30));
    end if;
    update public.portal_maquinas set datos = n, actualizada_en = now() where telefono = p.telefono and clave = p_clave;
  else raise exception 'datos_invalidos';
  end if;
  return public.mi_portal(p_enlace);
end $$;

-- ---------- Lo que el cliente pide ----------
create function public.pedir_portal(p_enlace uuid, p_clase text, p_ref text, p_mensaje text, p_datos jsonb, p_fotos text[]) returns json
language plpgsql security definer set search_path = '' as $$
declare p public.portales; d jsonb; hoy date := (now() at time zone 'America/Bogota')::date; empresa text; n public.pqr; f text; cual text; suorden text; pe public.pedidos; pt json; listo boolean := false;
  t text := trim(left(coalesce(p_mensaje, ''), 1900));
begin
  select * into p from public.portales where id = p_enlace and activo for update;
  if not found then raise exception 'sin_permiso'; end if;
  if p_clase is null or p_clase not in ('consulta','recogida','garantia','credito','referido','video','tecnico','traspaso','cierre','canje','cancelar','falla') then raise exception 'datos_invalidos'; end if;
  if (p_clase in ('traspaso','cierre') and p.nombre is not null) or (p_clase in ('credito','canje','cancelar','referido') and not p.ve_dinero) then raise exception 'sin_permiso'; end if;
  if coalesce(array_length(p_fotos, 1), 0) > 3 then raise exception 'datos_invalidos'; end if;
  if (select count(*) from public.pqr q where q.portal_id in (select y.id from public.portales y where y.telefono = p.telefono) and q.creada_en > now() - interval '1 day') >= 15 then raise exception 'demasiadas_solicitudes'; end if;
  d := privado.limpio(p_datos, case p_clase when 'recogida' then array['direccion','fecha','hora','contacto'] when 'credito' then array['valor','plazo'] when 'referido' then array['nombre','telefono','acepto']
    when 'video' then array['fecha','hora'] when 'tecnico' then array['estrellas'] when 'traspaso' then array['nombre','telefono'] when 'canje' then array['puntos'] else array[]::text[] end);
  if p_clase in ('consulta','garantia') then
    select 'OT-' || lpad(o.numero::text, 4, '0'), privado.clave_maquina(o) into suorden, cual from public.ordenes o where o.numero::text = p_ref and privado.tel(o.telefono) = p.telefono and (o.estado = 'entregado' or (p_clase = 'consulta' and o.estado <> 'anulado'));
    if not found or char_length(t) < 5 then raise exception 'datos_invalidos'; end if;
  elsif p_clase in ('falla','traspaso','recogida','video') then
    cual := nullif(p_ref, '');
    if cual is not null and privado.nombre_maquina(p.telefono, cual) is null or (cual is null and p_clase in ('falla','traspaso')) or (p_clase = 'falla' and char_length(t) < 5) then raise exception 'datos_invalidos'; end if;
  end if;
  if p_clase in ('recogida','video') and (privado.es_fecha(d->>'fecha') and (d->>'fecha')::date between hoy and hoy + 60 and d->>'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$') is not true
     or p_clase = 'recogida' and char_length(coalesce(d->>'direccion', '')) < 5
     or p_clase = 'credito' and (jsonb_typeof(d->'valor') = 'number' and (d->>'valor')::numeric between 1000 and 99999999999 and d->>'plazo' in ('15','30','45','60','90')) is not true
     or p_clase in ('referido','traspaso') and (char_length(d->>'nombre') >= 2 and char_length(privado.tel(d->>'telefono')) >= 7 and privado.tel(d->>'telefono') <> p.telefono) is not true
     or p_clase = 'referido' and (d->>'acepto') is distinct from 'true' then raise exception 'datos_invalidos'; end if;
  if p_clase = 'referido' and exists (select 1 from public.ordenes o where privado.tel(o.telefono) = privado.tel(d->>'telefono')) then raise exception 'ya_es_cliente'; end if;
  if p_clase = 'referido' and exists (select 1 from public.pqr q where q.clase = 'referido' and privado.tel(q.datos->>'telefono') = privado.tel(d->>'telefono')) then raise exception 'ya_referido'; end if;
  if p_clase = 'traspaso' then
    -- Sin serie, dos máquinas iguales se confundirían
    if not exists (select 1 from public.ordenes o where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado' and nullif(trim(o.serie), '') is not null and privado.clave_maquina(o) = cual) then raise exception 'falta_serie'; end if;
    if privado.vendida(p.telefono, cual) or exists (select 1 from public.pqr q where q.clase = 'traspaso' and privado.tel(q.telefono) = p.telefono and q.clave = cual and q.estado <> 'cerrada') then raise exception 'ya_pedido'; end if;
  elsif p_clase = 'tecnico' then
    if (jsonb_typeof(d->'estrellas') = 'number' and (d->>'estrellas')::numeric in (1,2,3,4,5)) is not true or not exists (select 1 from public.visitas v where v.codigo = p_ref and privado.tel(v.telefono) = p.telefono and v.estado = 'terminada') then raise exception 'datos_invalidos'; end if;
    if exists (select 1 from public.pqr q where q.clase = 'tecnico' and q.datos->>'visita' = p_ref) then raise exception 'ya_pedido'; end if;
    d := d || jsonb_build_object('visita', p_ref);
  elsif p_clase = 'canje' then
    perform pg_advisory_xact_lock(hashtext('canje' || p.telefono));
    pt := privado.puntos(p.telefono);
    if (jsonb_typeof(d->'puntos') = 'number' and (d->>'puntos')::numeric >= 1 and (d->>'puntos')::numeric = floor((d->>'puntos')::numeric) and (d->>'puntos')::numeric <= (pt->>'saldo')::numeric) is not true then raise exception 'sin_puntos'; end if;
    d := d || jsonb_build_object('descuento', (d->>'puntos')::numeric * (pt->>'vale')::numeric);
  elsif p_clase = 'cancelar' then
    select * into pe from public.pedidos x where x.numero::text = p_ref and privado.tel(x.telefono) = p.telefono and x.estado = 'pendiente' for update;
    if not found then raise exception 'pedido_cerrado'; end if;
    if exists (select 1 from public.pqr q where q.clase = 'cancelar' and q.datos->>'pedido' = p_ref) then raise exception 'ya_pedido'; end if;
    d := jsonb_build_object('pedido', p_ref);
    -- El día de la entrega puede ir en camino: ese lo confirma la oficina
    if pe.fecha > hoy then update public.pedidos set estado = 'anulado' where id = pe.id; listo := true; end if;
  end if;
  empresa := coalesce((select o.nombre from public.ordenes o where privado.tel(o.telefono) = p.telefono order by o.creada_en desc limit 1), 'Cliente');
  begin
    insert into public.pqr (clase, nombre, telefono, orden, clave, portal_id, mensaje, datos, estado, respuesta, cerrada_en)
      values (p_clase, left(case when p.nombre is null then empresa else p.nombre || ' (' || empresa || ')' end, 120), p.telefono, suorden, cual, p.id, case when char_length(t) >= 10 then t else trim('Desde su cuenta en línea. ' || t) end, d,
        case when listo then 'cerrada' else 'nueva' end, case when listo then 'El pedido quedó cancelado antes de despacharlo.' end, case when listo then now() end) returning * into n;
    foreach f in array coalesce(p_fotos, '{}') loop insert into public.portal_fotos (pqr_id, imagen) values (n.id, f); end loop;
  exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
  if p_clase = 'cierre' then update public.portales set activo = false where id = p.id; end if;
  insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  return json_build_object('numero', n.numero, 'listo', listo, 'portal', public.mi_portal(p_enlace));
end $$;

-- ---------- El operador abre el código pegado en la máquina ----------
create function public.maquina_operador(p_codigo text) returns json
language plpgsql security definer set search_path = '' as $$
declare marca text := privado.huella(); r json;
begin
  if coalesce(p_codigo, '') !~ '^[0-9a-f]{16}$' then return null; end if;
  delete from privado.consultas where en < now() - interval '1 day';
  if (select count(*) from privado.consultas where huella = marca and numero = -3000000000001 and en > now() - interval '1 hour') >= 120 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, -3000000000001);
  select json_build_object('equipo', privado.nombre_maquina(m.telefono, m.clave), 'apodo', m.datos->>'apodo', 'horas', m.datos->'lecturas'->-1->'h', 'manual', m.datos->>'manual',
    'hoy', (select r2.nombre from public.portal_revisiones r2 where r2.telefono = m.telefono and r2.clave = m.clave and (r2.en at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date order by r2.en desc limit 1)) into r
    from public.portal_maquinas m where m.codigo = p_codigo and not privado.vendida(m.telefono, m.clave) and exists (select 1 from public.portales p where p.telefono = m.telefono and p.nombre is null and p.activo);
  return r;
end $$;
create function public.reportar_operador(p_codigo text, p_clase text, p_nombre text, p_datos jsonb, p_foto text) returns text
language plpgsql security definer set search_path = '' as $$
declare marca text := privado.huella(); m public.portal_maquinas; d jsonb; k text; h numeric; hoy text := (now() at time zone 'America/Bogota')::date::text; q uuid; l jsonb;
begin
  if coalesce(p_codigo, '') !~ '^[0-9a-f]{16}$' or p_clase is null or p_clase not in ('falla','revision') or char_length(trim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'datos_invalidos'; end if;
  if (select count(*) from privado.consultas where huella = marca and numero = -3000000000002 and en > now() - interval '1 hour') >= 40 then raise exception 'demasiadas_solicitudes'; end if;
  insert into privado.consultas (huella, numero) values (marca, -3000000000002);
  select * into m from public.portal_maquinas where codigo = p_codigo for update;
  if not found or privado.vendida(m.telefono, m.clave) or not exists (select 1 from public.portales p where p.telefono = m.telefono and p.nombre is null and p.activo) then raise exception 'codigo_apagado'; end if;
  if p_clase = 'falla' then
    if char_length(trim(coalesce(p_datos->>'nota', ''))) < 5 then raise exception 'datos_invalidos'; end if;
    if (select count(*) from public.pqr x where x.clase = 'falla' and x.clave = m.clave and privado.tel(x.telefono) = m.telefono and x.creada_en > now() - interval '1 day') >= 6 then raise exception 'demasiadas_solicitudes'; end if;
    begin
      insert into public.pqr (clase, nombre, telefono, clave, portal_id, mensaje, datos)
        values ('falla', trim(p_nombre) || ' (operador)', m.telefono, m.clave, (select p.id from public.portales p where p.telefono = m.telefono and p.nombre is null), 'Falla reportada en la máquina: ' || trim(left(p_datos->>'nota', 1000)),
          privado.limpio(p_datos, array['parada']) || jsonb_build_object('operador', trim(p_nombre))) returning id into q;
      if p_foto is not null then insert into public.portal_fotos (pqr_id, imagen) values (q, p_foto); end if;
    exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
    if p_datos->>'parada' = 'true' then update public.portal_maquinas set datos = datos || '{"uso":"parada"}' where telefono = m.telefono and clave = m.clave; end if;
    insert into privado.por_avisar (clase) values ('pendientes');
  else
    if (select count(*) from public.portal_revisiones r where r.telefono = m.telefono and r.clave = m.clave and r.en > now() - interval '1 day') >= 8 then raise exception 'demasiadas_solicitudes'; end if;
    d := privado.limpio(p_datos, array['aceite','fugas','mangueras','refrigerante','llantas','luces','horas','nota'], 500);
    foreach k in array array['aceite','fugas','mangueras','refrigerante','llantas','luces'] loop if coalesce(d->>k, '') not in ('bien','mal','no') then raise exception 'datos_invalidos'; end if; end loop;
    if d ? 'horas' and (jsonb_typeof(d->'horas') = 'number' and (d->>'horas')::numeric between 0 and 999999) is not true then raise exception 'datos_invalidos'; end if;
    insert into public.portal_revisiones (telefono, clave, nombre, datos) values (m.telefono, m.clave, trim(p_nombre), d);
    h := (d->>'horas')::numeric; l := coalesce(m.datos->'lecturas', '[]');
    if h is not null and h >= coalesce((l->-1->>'h')::numeric, 0) then
      if l->-1->>'f' = hoy then l := l - (-1); end if;
      l := l || jsonb_build_object('h', h, 'f', hoy);
      update public.portal_maquinas set datos = datos || jsonb_build_object('lecturas', (select jsonb_agg(e.value order by e.ordinality) from jsonb_array_elements(l) with ordinality e where e.ordinality > jsonb_array_length(l) - 24)) where telefono = m.telefono and clave = m.clave;
    end if;
    if d::text !~ ': "mal"' then return 'ok'; end if;
  end if;
  insert into privado.por_avisar_cliente (telefono) select m.telefono where exists (select 1 from privado.avisos_cliente a join public.portales y on y.id = a.portal_id where y.telefono = m.telefono);
  perform privado.avisar();
  return 'ok';
end $$;

-- ---------- El cliente muestra el código y la recepción lo confirma ----------
create function public.revisar_codigo(p_orden uuid, p_codigo text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if privado.rol() is null or not privado.puede('equipos') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return exists (select 1 from public.ordenes o where o.id = p_orden and o.estado = 'listo' and privado.codigo_recoge(o.id) = regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g'));
end $$;

-- ---------- Avisos al celular del cliente. No llevan ningún dato y respetan las horas para no molestar ----------
create function public.avisarme(p_enlace uuid, p_destino text, p_si boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.portales where id = p_enlace and activo) then raise exception 'sin_permiso'; end if;
  delete from privado.avisos_cliente where destino = p_destino and portal_id = p_enlace;
  if p_si is not true then return false; end if;
  if (select count(*) from privado.avisos_cliente where portal_id = p_enlace) >= 5 then
    delete from privado.avisos_cliente where destino = (select destino from privado.avisos_cliente where portal_id = p_enlace order by en limit 1);
  end if;
  begin insert into privado.avisos_cliente (destino, portal_id) values (p_destino, p_enlace) on conflict (destino) do update set portal_id = excluded.portal_id, en = now();
  exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
  return true;
end $$;
create function privado.avisar_cliente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.por_avisar_cliente (telefono) select privado.tel(new.telefono)
    where exists (select 1 from privado.avisos_cliente a join public.portales p on p.id = a.portal_id where p.telefono = privado.tel(new.telefono) and p.activo);
  if found then perform privado.avisar(); end if;
  return null;
exception when others then return null; -- si el aviso falla, el cambio se guarda igual
end $$;
create trigger ordenes_avisar_cliente after update of estado on public.ordenes for each row when (old.estado is distinct from new.estado and new.estado <> 'anulado') execute function privado.avisar_cliente();
create trigger pqr_avisar_cliente after update of respuesta on public.pqr for each row when (new.portal_id is not null and new.respuesta is not null and old.respuesta is distinct from new.respuesta) execute function privado.avisar_cliente();
create function public.tomar_avisos_cliente() returns json
language plpgsql security definer set search_path = '' as $$
declare h text := to_char(now() at time zone 'America/Bogota', 'HH24:MI'); r json;
begin
  delete from privado.por_avisar_cliente where en < now() - interval '1 day';
  with b as (delete from privado.por_avisar_cliente x where not exists (select 1 from public.portal_cuentas c where c.telefono = x.telefono and c.datos ? 'desde' and c.datos ? 'hasta'
      and case when c.datos->>'desde' <= c.datos->>'hasta' then h >= c.datos->>'desde' and h < c.datos->>'hasta' else h >= c.datos->>'desde' or h < c.datos->>'hasta' end) returning x.telefono)
    select coalesce(json_agg(distinct a.destino), '[]') into r from b join public.portales p on p.telefono = b.telefono and p.activo join privado.avisos_cliente a on a.portal_id = p.id;
  return r;
end $$;
create or replace function public.quitar_destino(p text) returns void
language sql security definer set search_path = '' as $$ delete from public.suscripciones where destino = p; delete from privado.avisos_cliente where destino = p $$;
revoke all on function privado.avisar_cliente() from public;

revoke all on function public.mi_portal(uuid), public.guardar_portal(uuid,text,text,jsonb,text), public.pedir_portal(uuid,text,text,text,jsonb,text[]), public.aprobar_portal(uuid,uuid,boolean), public.avisarme(uuid,text,boolean),
  public.maquina_operador(text), public.reportar_operador(text,text,text,jsonb,text), public.revisar_codigo(uuid,text), public.tomar_avisos_cliente() from public, anon, authenticated;
grant execute on function public.mi_portal(uuid), public.guardar_portal(uuid,text,text,jsonb,text), public.pedir_portal(uuid,text,text,text,jsonb,text[]), public.aprobar_portal(uuid,uuid,boolean), public.avisarme(uuid,text,boolean),
  public.maquina_operador(text), public.reportar_operador(text,text,text,jsonb,text) to anon, authenticated;
grant execute on function public.revisar_codigo(uuid,text) to authenticated;
grant execute on function public.tomar_avisos_cliente() to service_role;

-- La copia de cada noche también guarda el portal (sin las fotos)
do $$
declare d text := pg_get_functiondef('privado.respaldar()'::regprocedure); n text;
begin
  n := replace(d, '''public.saldos'',', '''public.saldos'',''public.portal_cuentas'',''public.portal_maquinas'',''public.portal_aprobaciones'',''public.portal_revisiones'',');
  if n = d then raise exception 'respaldar cambió: revise la migración'; end if;
  execute n;
end $$;
