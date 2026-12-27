-- La página muestra el taller sin nombres de clientes, y la cuenta del cliente queda completa.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop function public.taller_vivo(), public.constancia_visita(text,text), public.mi_portal_mas(uuid), public.fotos_avance(uuid,bigint), 
--   public.aprobar_parte(uuid,uuid,integer[],integer[]), public.portal_extra(uuid,text,text,jsonb), public.ver_prestado(uuid), privado.garantia_termina(), privado.servicio_de(text), public.cambiar_telefono(uuid), public.subir_flota(uuid,jsonb);
--   select cron.unschedule('garantia_termina'); y vuelva a crear verificar_documento (023), guardar_portal y pedir_portal (024). Las tablas nuevas pueden quedarse.

-- ---------- Listas que salen en la página ----------
insert into privado.clases (tipo, quien, modulo, aviso) values
  ('preciodesde','J',null,null), ('municipioweb','J',null,null), ('glosariofoto','J',null,null), ('semanaweb','J',null,null), ('estudioweb','J',null,null), ('distribuyeweb','J',null,null);

alter table public.pqr drop constraint pqr_clase_check;
alter table public.pqr add constraint pqr_clase_check check (clase in ('peticion','queja','reclamo','sugerencia','trabajo','llamada','pregunta','proveedor','convenio','volumen','capacitacion','maquina','reserva','avisame','llegada',
  'consulta','recogida','garantia','credito','referido','video','tecnico','traspaso','cierre','canje','cancelar','falla',
  'colegio','foto','mirar','recoger','retomar','gracias','datos'));
do $$
declare d text; n text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = 'enviar_solicitud';
  n := replace(d, '''maquina'',''reserva''', '''maquina'',''reserva'',''colegio''');
  if n = d then raise exception 'enviar_solicitud cambió: revise la migración'; end if;
  execute n;
end $$;

-- De qué servicio es un trabajo, según las palabras de la orden
create function privado.servicio_de(t text) returns text language sql immutable set search_path = '' as $$
  select case when x ~ 'neumatic|compresor' then 'neumatica' when x ~ 'mangue|racor|acople' then 'mangueras' when x ~ 'cilindro|gato|vastago|botella' then 'cilindros' when x ~ 'bomba' then 'bombas'
    when x ~ 'torno|maquinad|fresa|rectific|bruñ|croma|soldad' then 'maquinado' when x ~ 'motor|culata|inyec|diesel' then 'motores' when x ~ 'mantenimiento|aceite|filtro|revision|engras' then 'mantenimiento' end
  from (select translate(lower(coalesce(t, '')), 'áéíóúü', 'aeiouu') x) y $$;

-- Cuentas del taller. Solo números: ningún cliente, equipo ni orden. Los grupos muy pequeños no salen
create function public.taller_vivo() returns json
language sql stable security definer set search_path = '' as $$
  with h as (select (now() at time zone 'America/Bogota')::date d),
  o as (select x.*, privado.servicio_de(concat_ws(' ', x.equipo, x.falla, x.diagnostico, x.solucion)) s from public.ordenes x where x.estado <> 'anulado'),
  f as (select * from public.fichas where estado = 'activa' and tipo in ('preciodesde','municipioweb','glosariofoto','semanaweb','estudioweb','distribuyeweb'))
  select json_build_object(
    'taller', (select count(*) from o where estado <> 'entregado'),
    'pedidos', coalesce((select json_agg(json_build_object('s', s, 'n', n) order by n desc, s) from (select s, count(*) n from o where s is not null and creada_en > now() - interval '30 days' group by s having count(*) >= 2) x), '[]'),
    'hora', (select s from o where s is not null and creada_en > now() - interval '180 days' and abs(extract(hour from creada_en at time zone 'America/Bogota') - extract(hour from now() at time zone 'America/Bogota')) <= 1 group by s having count(*) >= 3 order by count(*) desc, s limit 1),
    'dias', coalesce((select json_agg(json_build_object('s', s, 'd', d) order by s) from (select s, greatest(1, round(avg(extract(epoch from entregada_en - creada_en) / 86400)::numeric, 0)) d from o where s is not null and estado = 'entregado' and entregada_en > now() - interval '1 year' group by s having count(*) >= 3) x), '[]'),
    'marcas', coalesce((select json_agg(json_build_object('m', m, 'n', n) order by n desc, m) from (select initcap(trim(marca)) m, count(*) n from o where estado = 'entregado' and char_length(trim(marca)) between 2 and 24 group by 1 having count(*) >= 3 order by 2 desc limit 24) x), '[]'),
    'lugares', coalesce((select json_agg(titulo order by titulo) from (select titulo from f where tipo = 'municipioweb' order by titulo limit 80) x), '[]'),
    'municipios', coalesce((select json_agg(json_build_object('m', m, 'n', n)) from (select k.m, count(*) n from public.visitas v cross join unnest(array['Neiva','Pitalito','Garzón','La Plata','Campoalegre','Rivera','Palermo','Aipe','Villavieja','Tello','Baraya','Algeciras','Hobo','Gigante','Yaguará','Íquira','Teruel','Santa María','Tesalia','Paicol','Nátaga','El Agrado','El Pital','Altamira','Guadalupe','Suaza','Acevedo','Tarqui','Timaná','Elías','Oporapa','Saladoblanco','Isnos','San Agustín','Palestina','La Argentina','Colombia']) k(m)
        where v.estado = 'terminada' and translate(lower(v.lugar), 'áéíóúü', 'aeiouu') ~ ('\m' || translate(lower(k.m), 'áéíóúü', 'aeiouu') || '\M') and (k.m <> 'Colombia' or translate(lower(v.lugar), 'áéíóúü', 'aeiouu') ~ 'colombia,? huila') group by k.m) x), '[]'),
    'precios', coalesce((select json_agg(json_build_object('s', titulo, 'v', datos->'valor', 't', datos->>'texto') order by titulo) from (select * from f where tipo = 'preciodesde' and jsonb_typeof(datos->'valor') = 'number' order by titulo limit 40) x), '[]'),
    'glosario', coalesce((select json_agg(json_build_object('p', titulo, 'f', datos->>'foto', 't', datos->>'texto') order by titulo) from (select * from f where tipo = 'glosariofoto' and datos ? 'foto' order by titulo limit 60) x), '[]'),
    'semana', (select json_build_object('p', titulo, 'r', datos->>'respuesta', 'q', datos->>'quien', 'f', fecha) from f, h where tipo = 'semanaweb' and fecha <= h.d order by fecha desc, creado_en desc limit 1),
    'estudio', coalesce((select json_agg(json_build_object('t', titulo, 'x', datos->>'texto', 'u', case when datos->>'enlace' ~ '^https://[^\s<>"]+$' then datos->>'enlace' end) order by creado_en desc) from (select * from f where tipo = 'estudioweb' order by creado_en desc limit 40) x), '[]'),
    'distribuye', coalesce((select json_agg(json_build_object('t', titulo, 'x', datos->>'texto', 'd', datos->>'documento', 'h', hasta, 'u', case when datos->>'enlace' ~ '^https://[^\s<>"]+$' then datos->>'enlace' end) order by titulo) from (select f.* from f, h where tipo = 'distribuyeweb' and (hasta is null or hasta >= h.d) order by titulo limit 40) x), '[]')) $$;

-- Constancia de que el técnico fue: la pide el cliente con su código y su teléfono
create function public.constancia_visita(p_codigo text, p_telefono text) returns json
language plpgsql security definer set search_path = '' as $$
declare marca text := privado.huella(); r json;
begin
  if (select count(*) from privado.consultas where huella = marca and en > now() - interval '1 hour') >= 20 then raise exception 'demasiadas_consultas'; end if;
  insert into privado.consultas (huella, numero) values (marca, -2000000000002);
  if char_length(privado.tel(p_telefono)) < 7 then return null; end if;
  select json_build_object('codigo', v.codigo, 'fecha', v.fecha, 'nombre', v.nombre, 'equipo', v.equipo, 'lugar', v.lugar, 'terminada', v.estado = 'terminada', 'verificar', 'S-' || upper(left(replace(v.id::text, '-', ''), 10)),
      'tecnico', (select nullif(trim(p.nombre), '') from privado.administradores p join auth.users u on lower(u.email) = lower(p.correo) where u.id = v.responsable_id limit 1),
      'llego', (select a.creado_en from public.actas a where a.visita_id = v.id and a.tipo = 'llegada' and a.anulado_en is null order by a.creado_en limit 1)) into r
    from public.visitas v where v.codigo = upper(trim(left(coalesce(p_codigo, ''), 20))) and privado.tel(v.telefono) = privado.tel(p_telefono);
  return r;
end $$;
do $$
declare d text := pg_get_functiondef('public.verificar_documento(text)'::regprocedure); n text;
begin
  n := replace(replace(d, '^[ROCVK]', '^[ROCVKS]'), 'else select json_build_object(''clase'', ''Constancia de capacitación''', 'elsif left(c, 1) = ''S'' then select json_build_object(''clase'', ''Constancia de visita técnica'', ''fecha'', v.fecha, ''equipo'', v.equipo, ''vale'', v.estado = ''terminada'') into r from public.visitas v where left(replace(v.id::text, ''-'', ''''), 10) = k;
  else select json_build_object(''clase'', ''Constancia de capacitación''');
  if n = d or n not like '%visita técnica%' then raise exception 'verificar_documento cambió: revise la migración'; end if;
  execute n;
end $$;

-- ---------- Cuenta del cliente ----------
-- Fotos del avance que el taller escoge mostrar. Van pequeñas, dentro de la respuesta, sin dirección pública
create table public.portal_avance (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes(id) on delete restrict,
  etapa text not null check (etapa in ('llegada','desarme','reparacion','prueba')),
  texto text check (char_length(texto) <= 160),
  imagen text not null check (char_length(imagen) between 100 and 130000 and imagen ~ '^/9j/[A-Za-z0-9+/]+=*$'),
  oculta boolean not null default false,
  creada_en timestamptz not null default now(), creada_por uuid default auth.uid()
);
create index portal_avance_orden on public.portal_avance (orden_id, creada_en);
-- Lo que el cliente no aprobó y dejó para después
create table public.portal_despues (
  id uuid primary key default gen_random_uuid(),
  telefono text not null check (telefono ~ '^\d{7,10}$'),
  orden_id uuid not null references public.ordenes(id) on delete restrict,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  iva smallint not null default 0, estado text not null default 'pendiente' check (estado in ('pendiente','pedido','quitado')),
  creado_en timestamptz not null default now()
);
create index portal_despues_tel on public.portal_despues (telefono);
create index portal_despues_orden on public.portal_despues (orden_id);
-- Trabajos adicionales que el cliente puede sumar a una cotización
create table public.cotizaciones_extra (
  id bigint generated always as identity primary key,
  cotizacion_id uuid not null references public.cotizaciones(id) on delete restrict,
  d text not null check (char_length(trim(d)) between 1 and 160), c numeric not null check (c between 0.01 and 9999), v numeric not null check (v between 0 and 999999999)
);
create index cotizaciones_extra_cual on public.cotizaciones_extra (cotizacion_id);
-- Enlace que vence: otra persona ve una sola orden, sin valores
create table public.portal_prestados (
  id uuid primary key default gen_random_uuid(),
  portal_id uuid not null references public.portales(id) on delete cascade,
  orden_id uuid not null references public.ordenes(id) on delete restrict,
  persona text not null check (char_length(persona) between 2 and 80),
  hasta date not null, quitado boolean not null default false, creado_en timestamptz not null default now()
);
create index portal_prestados_portal on public.portal_prestados (portal_id);
create index portal_prestados_orden on public.portal_prestados (orden_id);
-- Cómo se reparten el pago dos dueños de la misma orden
create table public.portal_reparto (
  orden_id uuid primary key references public.ordenes(id) on delete restrict,
  partes jsonb not null check (jsonb_typeof(partes) = 'array' and char_length(partes::text) <= 1200), en timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['portal_avance','portal_despues','cotizaciones_extra','portal_prestados','portal_reparto'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
create policy portal_avance_ver on public.portal_avance for select to authenticated using ((select privado.rol()) is not null and (select privado.puede('equipos')));
grant insert (orden_id, etapa, texto, imagen), update (oculta, texto) on public.portal_avance to authenticated;
create policy portal_avance_crear on public.portal_avance for insert to authenticated with check ((select privado.puede('equipos')) and exists (select 1 from public.ordenes o where o.id = orden_id));
create policy portal_avance_cambiar on public.portal_avance for update to authenticated using ((select privado.es_equipo()) or creada_por = (select auth.uid())) with check ((select privado.es_equipo()) or creada_por = (select auth.uid()));
create policy portal_despues_ver on public.portal_despues for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('dinero')));
grant update (estado) on public.portal_despues to authenticated;
create policy portal_despues_cambiar on public.portal_despues for update to authenticated using ((select privado.es_equipo()) and (select privado.puede('dinero'))) with check ((select privado.es_equipo()) and (select privado.puede('dinero')));
create policy cotizaciones_extra_ver on public.cotizaciones_extra for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('dinero')));
grant insert (cotizacion_id, d, c, v) on public.cotizaciones_extra to authenticated;
create policy cotizaciones_extra_crear on public.cotizaciones_extra for insert to authenticated with check ((select privado.es_equipo()) and (select privado.puede('dinero')) and exists (select 1 from public.cotizaciones c where c.id = cotizacion_id and c.estado = 'enviada'));
create policy portal_prestados_ver on public.portal_prestados for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('clientes')));
create policy portal_reparto_ver on public.portal_reparto for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('dinero')));

-- Máximo 40 fotos por orden, y el cliente recibe el aviso en su celular
create function privado.avance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if (select count(*) from public.portal_avance where orden_id = new.orden_id) >= 40 then raise exception 'muchas_fotos' using errcode = 'P0001'; end if;
  select privado.tel(telefono) into t from public.ordenes where id = new.orden_id;
  if not exists (select 1 from public.portal_avance where orden_id = new.orden_id and creada_en > now() - interval '30 minutes') then
    insert into privado.por_avisar_cliente (telefono) select t where exists (select 1 from privado.avisos_cliente a join public.portales p on p.id = a.portal_id where p.telefono = t and p.activo);
    if found then perform privado.avisar(); end if;
  end if;
  return new;
end $$;
create trigger portal_avance_control before insert on public.portal_avance for each row execute function privado.avance();
create function public.fotos_avance(p_enlace uuid, p_orden bigint) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('e', a.etapa, 't', a.texto, 'i', a.imagen, 'en', a.creada_en) order by a.creada_en), '[]') from public.portal_avance a join public.ordenes o on o.id = a.orden_id
   where not a.oculta and o.numero = p_orden and o.estado <> 'anulado' and (exists (select 1 from public.portales p where p.id = p_enlace and p.activo and p.telefono = privado.tel(o.telefono))
     or exists (select 1 from public.portal_prestados r join public.portales p on p.id = r.portal_id where r.id = p_enlace and p.activo and not r.quitado and r.orden_id = o.id and r.hasta >= (now() at time zone 'America/Bogota')::date)) $$;

-- La orden que se le prestó a otra persona. Sin valores y solo hasta la fecha que puso el dueño
create function public.ver_prestado(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('persona', r.persona, 'hasta', r.hasta, 'orden', o.numero, 'equipo', o.equipo, 'marca', o.marca, 'modelo', o.modelo, 'serie', o.serie, 'estado', o.estado, 'recibida', o.creada_en, 'prometida', o.prometida, 'entregada', o.entregada_en, 'falla', o.falla, 'solucion', o.solucion,
      'fotos', (select count(*) from public.portal_avance a where a.orden_id = o.id and not a.oculta))
    from public.portal_prestados r join public.portales p on p.id = r.portal_id and p.activo join public.ordenes o on o.id = r.orden_id
   where r.id = p_enlace and not r.quitado and r.hasta >= (now() at time zone 'America/Bogota')::date and o.estado <> 'anulado' and privado.tel(o.telefono) = p.telefono $$;

create function public.mi_portal_mas(p_enlace uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'fotos', coalesce((select json_object_agg(x.numero, x.n) from (select o.numero, count(*) n from public.portal_avance a join public.ordenes o on o.id = a.orden_id where privado.tel(o.telefono) = p.telefono and not a.oculta group by 1) x), '{}'),
    'despues', case when p.ve_dinero then coalesce((select json_agg(json_build_object('id', d.id, 'orden', o.numero, 'clave', privado.clave_maquina(o), 'items', d.items, 'iva', d.iva, 'estado', d.estado, 'en', d.creado_en) order by d.creado_en desc) from public.portal_despues d join public.ordenes o on o.id = d.orden_id where d.telefono = p.telefono and d.estado <> 'quitado'), '[]') else '[]' end,
    'hechos', case when p.ve_dinero then coalesce((select json_agg(json_build_object('orden', x.numero, 'clave', privado.clave_maquina(x.o), 'fecha', x.creada_en, 'items', x.items)) from (select o.numero, o, o.creada_en, c.items from public.cotizaciones c join public.ordenes o on o.id = c.orden_id where privado.tel(o.telefono) = p.telefono and o.estado <> 'anulado' and c.estado = 'aceptada' order by o.creada_en desc limit 80) x), '[]') else '[]' end,
    'contratos', case when p.ve_dinero and p.nombre is null then coalesce((select json_agg(json_build_object('titulo', f.titulo, 'desde', f.fecha, 'hasta', f.hasta, 'cubre', f.datos->>'cubre', 'visitas', f.datos->'visitas', 'valor', f.datos->'valor') order by f.hasta desc) from public.fichas f where f.tipo = 'contrato' and f.estado <> 'anulada' and privado.tel(f.datos->>'telefono') = p.telefono), '[]') else '[]' end,
    'ahorro', case when p.ve_dinero then json_build_object('puntos', (select coalesce(sum((q.datos->>'descuento')::numeric), 0) from public.pqr q where q.clase = 'canje' and q.datos->>'aprobado' = 'si' and q.datos->>'descuento' ~ '^\d+(\.\d+)?$' and privado.tel(q.telefono) = p.telefono)) end,
    'prestados', coalesce((select json_agg(json_build_object('id', r.id, 'orden', o.numero, 'persona', r.persona, 'hasta', r.hasta) order by r.creado_en desc) from public.portal_prestados r join public.ordenes o on o.id = r.orden_id where r.portal_id = p.id and not r.quitado and r.hasta >= (now() at time zone 'America/Bogota')::date), '[]'),
    'repartos', case when p.ve_dinero then coalesce((select json_object_agg(o.numero, r.partes) from public.portal_reparto r join public.ordenes o on o.id = r.orden_id where privado.tel(o.telefono) = p.telefono), '{}') else '{}' end)
  from public.portales p where p.id = p_enlace and p.activo $$;

-- Lo que el cliente guarda sin que nadie más intervenga
create function public.portal_extra(p_enlace uuid, p_que text, p_ref text, p_datos jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare p public.portales; o public.ordenes; r uuid; suma numeric;
begin
  select * into p from public.portales where id = p_enlace and activo;
  if not found then raise exception 'sin_permiso'; end if;
  if p_que = 'quitar_prestado' then update public.portal_prestados set quitado = true where id::text = p_ref and portal_id = p.id; return public.mi_portal_mas(p_enlace); end if;
  if p_que = 'quitar_despues' and p.ve_dinero then update public.portal_despues set estado = 'quitado' where id::text = p_ref and telefono = p.telefono; return public.mi_portal_mas(p_enlace); end if;
  select * into o from public.ordenes x where x.numero::text = p_ref and privado.tel(x.telefono) = p.telefono and x.estado <> 'anulado';
  if not found then raise exception 'datos_invalidos'; end if;
  if p_que = 'prestar' then
    if char_length(trim(coalesce(p_datos->>'persona', ''))) not between 2 and 80 or not privado.es_fecha(p_datos->>'hasta') or (p_datos->>'hasta')::date not between (now() at time zone 'America/Bogota')::date and (now() at time zone 'America/Bogota')::date + 90 then raise exception 'datos_invalidos'; end if;
    if (select count(*) from public.portal_prestados where portal_id = p.id and creado_en > now() - interval '1 day') >= 10 then raise exception 'demasiadas_solicitudes'; end if;
    insert into public.portal_prestados (portal_id, orden_id, persona, hasta) values (p.id, o.id, trim(p_datos->>'persona'), (p_datos->>'hasta')::date);
  elsif p_que = 'partir' and p.ve_dinero then
    if jsonb_typeof(p_datos->'partes') is distinct from 'array' or jsonb_array_length(p_datos->'partes') not between 2 and 4 or exists (select 1 from jsonb_array_elements(p_datos->'partes') e where jsonb_typeof(e->'v') is distinct from 'number' or (e->>'v')::numeric <= 0 or char_length(trim(coalesce(e->>'n', ''))) not between 2 and 60) then raise exception 'datos_invalidos'; end if;
    select sum((e->>'v')::numeric) into suma from jsonb_array_elements(p_datos->'partes') e;
    if o.valor is null or suma <> o.valor then raise exception 'no_suma'; end if;
    insert into public.portal_reparto (orden_id, partes) values (o.id, (select jsonb_agg(jsonb_build_object('n', trim(e->>'n'), 'v', (e->>'v')::numeric)) from jsonb_array_elements(p_datos->'partes') e)) on conflict (orden_id) do update set partes = excluded.partes, en = now();
  else raise exception 'datos_invalidos'; end if;
  return public.mi_portal_mas(p_enlace);
end $$;

-- Aprobar unos renglones, sumar adicionales y dejar el resto para después. Se hace como una versión nueva: la cotización original queda guardada
create function public.aprobar_parte(p_enlace uuid, p_cotizacion uuid, p_renglones integer[], p_extras integer[] default '{}') returns json
language plpgsql security definer set search_path = '' as $$
declare p public.portales; c public.cotizaciones; si jsonb; no jsonb; mas jsonb; n public.cotizaciones; r json;
begin
  select * into p from public.portales where id = p_enlace and activo;
  if not found or not p.ve_dinero or p.puede = 'nada' then raise exception 'sin_permiso'; end if;
  select z.* into c from public.cotizaciones z join public.ordenes o on o.id = z.orden_id where z.enlace = p_cotizacion and privado.tel(o.telefono) = p.telefono for update of z;
  if not found or (public.ver_cotizacion(p_cotizacion)->>'abierta')::boolean is not true then raise exception 'cotizacion_cerrada'; end if;
  select coalesce(jsonb_agg(e.value order by e.ordinality) filter (where e.ordinality - 1 = any (coalesce(p_renglones, '{}'))), '[]'), coalesce(jsonb_agg(e.value order by e.ordinality) filter (where not e.ordinality - 1 = any (coalesce(p_renglones, '{}'))), '[]') into si, no from jsonb_array_elements(c.items) with ordinality e;
  if jsonb_array_length(si) = 0 then raise exception 'datos_invalidos'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('d', x.d, 'c', x.c, 'v', x.v) order by x.i), '[]') into mas from (select e.*, row_number() over (order by e.id) - 1 i from public.cotizaciones_extra e where e.cotizacion_id = c.id) x where x.i = any (coalesce(p_extras, '{}'));
  if jsonb_array_length(no) = 0 and jsonb_array_length(mas) = 0 then return json_build_object('enlace', c.enlace, 'paso', public.aprobar_portal(p_enlace, c.enlace, true)->'paso'); end if;
  insert into public.cotizaciones (orden_id, items, iva, dias, nota, condiciones, version_de, creada_por, total) values (c.orden_id, si || mas, c.iva, c.dias, c.nota, c.condiciones, c.id, c.creada_por, 1) returning * into n;
  if jsonb_array_length(no) > 0 then insert into public.portal_despues (telefono, orden_id, items, iva) values (p.telefono, c.orden_id, no, c.iva); end if;
  r := public.aprobar_portal(p_enlace, n.enlace, true);
  insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  return json_build_object('enlace', n.enlace, 'paso', r->'paso');
end $$;
-- La cotización trae sus adicionales
do $$
declare d text := pg_get_functiondef('public.ver_cotizacion(uuid)'::regprocedure); n text;
begin
  n := replace(d, '''fotos'', (select', '''extras'', (select coalesce(json_agg(json_build_object(''d'', e.d, ''c'', e.c, ''v'', e.v) order by e.id), ''[]'') from public.cotizaciones_extra e where e.cotizacion_id = c.id), ''fotos'', (select');
  if n = d then raise exception 'ver_cotizacion cambió: revise la migración'; end if;
  execute n;
  d := pg_get_functiondef('public.guardar_portal(uuid,text,text,jsonb,text)'::regprocedure);
  n := replace(d, '''factdir'',''presupuesto'']', '''factdir'',''presupuesto'',''aceite'',''color'',''gusto'']');
  if n = d then raise exception 'guardar_portal cambió: revise la migración'; end if;
  d := n;
  -- La empresa busca la máquina con su propio número y la agrupa por proyecto
  n := replace(replace(d, '- ''manual'') ||', '- ''manual'' - ''codigo'' - ''proyecto'') ||'), 'array[''apodo'',''uso'',''cada'',''ultimo'',''manual'']', 'array[''apodo'',''uso'',''cada'',''ultimo'',''manual'',''codigo'',''proyecto'']');
  if n = d then raise exception 'guardar_portal cambió: revise la migración'; end if;
  execute n;
end $$;
-- Máquinas que la empresa sube desde Excel aunque nunca hayan venido al taller
create table public.portal_flota (
  telefono text not null check (telefono ~ '^\d{7,10}$'), clave text not null check (char_length(clave) between 1 and 240),
  equipo text not null check (char_length(equipo) between 2 and 80), marca text check (char_length(marca) <= 60), modelo text check (char_length(modelo) <= 60), serie text check (char_length(serie) <= 60),
  codigo text check (char_length(codigo) <= 40), proyecto text check (char_length(proyecto) <= 80), en timestamptz not null default now(), primary key (telefono, clave)
);
alter table public.portal_flota enable row level security;
revoke all on public.portal_flota from anon, authenticated;
grant select on public.portal_flota to authenticated;
create policy portal_flota_ver on public.portal_flota for select to authenticated using ((select privado.es_equipo()) and (select privado.puede('clientes')));
do $$
declare d text := pg_get_functiondef('privado.nombre_maquina(text,text)'::regprocedure); n text;
begin
  n := replace(d, ') x order by', ' union all select f.equipo, f.marca, f.modelo, f.en from public.portal_flota f where f.telefono = p_tel and f.clave = p_clave) x order by');
  if n = d then raise exception 'nombre_maquina cambió: revise la migración'; end if;
  execute n;
end $$;
create function public.subir_flota(p_enlace uuid, p_filas jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare p public.portales; e jsonb; k text; n integer := 0;
begin
  select * into p from public.portales where id = p_enlace and activo;
  if not found or not p.ve_dinero then raise exception 'sin_permiso'; end if;
  if jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) not between 1 and 300 or (select count(*) from public.portal_flota where telefono = p.telefono) + jsonb_array_length(p_filas) > 600 then raise exception 'datos_invalidos'; end if;
  for e in select * from jsonb_array_elements(p_filas) loop
    k := coalesce(nullif(regexp_replace(lower(coalesce(e->>'serie', '')), '[^a-z0-9ñáéíóú]', '', 'g'), ''), regexp_replace(lower(concat_ws(' ', e->>'equipo', e->>'marca', e->>'modelo', case when coalesce(e->>'serie', '') = '' then e->>'codigo' end)), '[^a-z0-9ñáéíóú]', '', 'g'));
    if k = '' then raise exception 'datos_invalidos'; end if;
    begin
      insert into public.portal_flota (telefono, clave, equipo, marca, modelo, serie, codigo, proyecto) values (p.telefono, k, trim(e->>'equipo'), nullif(trim(e->>'marca'), ''), nullif(trim(e->>'modelo'), ''), nullif(trim(e->>'serie'), ''), nullif(trim(e->>'codigo'), ''), nullif(trim(e->>'proyecto'), ''))
        on conflict (telefono, clave) do update set equipo = excluded.equipo, marca = excluded.marca, modelo = excluded.modelo, serie = excluded.serie, codigo = excluded.codigo, proyecto = excluded.proyecto;
    exception when check_violation or not_null_violation then raise exception 'datos_invalidos'; end;
    insert into public.portal_maquinas (telefono, clave, datos) values (p.telefono, k, jsonb_strip_nulls(jsonb_build_object('codigo', nullif(left(trim(e->>'codigo'), 40), ''), 'proyecto', nullif(left(trim(e->>'proyecto'), 80), ''))))
      on conflict (telefono, clave) do update set datos = public.portal_maquinas.datos || excluded.datos, actualizada_en = now();
    n := n + 1;
  end loop;
  return n;
end $$;
do $$
declare d text := pg_get_functiondef('public.mi_portal_mas(uuid)'::regprocedure); n text;
begin
  n := replace(d, '''prestados'', coalesce', '''flota'', coalesce((select json_agg(json_build_object(''clave'', f.clave, ''equipo'', f.equipo, ''marca'', f.marca, ''modelo'', f.modelo, ''serie'', f.serie) order by f.equipo, f.clave) from public.portal_flota f where f.telefono = p.telefono), ''[]''), ''prestados'', coalesce');
  if n = d then raise exception 'mi_portal_mas'; end if;
  execute n;
end $$;

-- Pedidos nuevos del cliente
do $$
declare d text := pg_get_functiondef('public.pedir_portal(uuid,text,text,text,jsonb,text[])'::regprocedure); n text; a text;
begin
  n := replace(d, '''cancelar'',''falla'') then raise', '''cancelar'',''falla'',''foto'',''mirar'',''recoger'',''retomar'',''gracias'',''datos'') then raise');
  if n = d then raise exception 'pedir_portal 1'; end if; a := n;
  n := replace(a, 'when ''canje'' then array[''puntos'']', 'when ''canje'' then array[''puntos''] when ''mirar'' then array[''fecha'',''hora''] when ''recoger'' then array[''fecha'',''hora'',''quien''] when ''datos'' then array[''telefono'',''correo'',''direccion''] when ''consulta'' then array[''renglon'',''oc''] when ''recogida'' then array[''direccion'',''fecha'',''hora'',''contacto'',''oc'']');
  if n = a then raise exception 'pedir_portal 2'; end if; a := n;
  -- El «when recogida» original va primero y sigue mandando: solo se le suma el número de orden de la empresa
  n := replace(a, 'array[''direccion'',''fecha'',''hora'',''contacto''] when ''credito''', 'array[''direccion'',''fecha'',''hora'',''contacto'',''oc''] when ''credito''');
  if n = a then raise exception 'pedir_portal 3'; end if; a := n;
  n := replace(a, 'if p_clase in (''consulta'',''garantia'') then', 'if p_clase in (''foto'',''mirar'',''recoger'',''gracias'') then
    select ''OT-'' || lpad(o.numero::text, 4, ''0''), privado.clave_maquina(o) into suorden, cual from public.ordenes o where o.numero::text = p_ref and privado.tel(o.telefono) = p.telefono
      and case p_clase when ''gracias'' then o.estado = ''entregado'' when ''recoger'' then o.estado = ''listo'' else o.estado not in (''entregado'',''anulado'') end;
    if not found or (p_clase in (''foto'',''gracias'') and char_length(t) < 5) then raise exception ''datos_invalidos''; end if;
    if p_clase = ''gracias'' and exists (select 1 from public.pqr q where q.clase = ''gracias'' and q.orden = suorden and q.portal_id = p.id) then raise exception ''ya_pedido''; end if;
  elsif p_clase = ''retomar'' then
    select ''OT-'' || lpad(o.numero::text, 4, ''0''), privado.clave_maquina(o) into suorden, cual from public.portal_despues x join public.ordenes o on o.id = x.orden_id where x.id::text = p_ref and x.telefono = p.telefono and x.estado = ''pendiente'';
    if not found then raise exception ''ya_pedido''; end if;
    update public.portal_despues set estado = ''pedido'' where id::text = p_ref;
  elsif p_clase = ''datos'' then
    if d = ''{}'' or coalesce(d->>''correo'', ''a@b.co'') !~ ''^[^@\s]+@[^@\s]+\.[^@\s]+$'' or (d ? ''telefono'' and char_length(privado.tel(d->>''telefono'')) < 7) then raise exception ''datos_invalidos''; end if;
    if exists (select 1 from public.pqr q where q.clase = ''datos'' and q.portal_id = p.id and q.estado <> ''cerrada'') then raise exception ''ya_pedido''; end if;
  elsif p_clase in (''consulta'',''garantia'') then');
  if n = a then raise exception 'pedir_portal 4'; end if; a := n;
  n := replace(a, 'if p_clase in (''recogida'',''video'') and', 'if p_clase in (''recogida'',''video'',''mirar'',''recoger'') and');
  if n = a then raise exception 'pedir_portal 5'; end if; a := n;
  n := replace(a, 'if p_clase = ''cierre'' then', 'if p_clase = ''gracias'' then
    -- Le llega al técnico y queda en su historial
    insert into public.fichas (tipo, titulo, persona_id, fecha, datos) select ''reconocimiento'', left(''Un cliente le agradece por '' || suorden || '': '' || t, 120), o.tecnico_id, hoy, jsonb_build_object(''cliente'', true, ''texto'', left(t, 600)) from public.ordenes o where ''OT-'' || lpad(o.numero::text, 4, ''0'') = suorden and o.tecnico_id is not null;
  end if;
  if p_clase = ''cierre'' then');
  if n = a then raise exception 'pedir_portal 6'; end if;
  execute n;
end $$;
-- Quien no maneja dinero tampoco ve los trabajos aplazados ni los datos de la cuenta
do $$
declare d text := pg_get_functiondef('public.mi_portal(uuid)'::regprocedure); n text;
begin
  n := replace(d, '''cierre'',''referido'')', '''cierre'',''referido'',''retomar'',''datos'')');
  if n = d then raise exception 'mi_portal cambió: revise la migración'; end if;
  execute n;
  -- Una máquina de la flota sin órdenes también cuenta como propia (el nombre ya la encuentra)
end $$;

-- El cliente cambió de número: el historial, la cuenta y las máquinas pasan juntos al teléfono nuevo
alter table public.portal_maquinas_foto drop constraint portal_maquinas_foto_telefono_clave_fkey, add constraint portal_maquinas_foto_telefono_clave_fkey foreign key (telefono, clave) references public.portal_maquinas on delete restrict on update cascade;
alter table public.portal_revisiones drop constraint portal_revisiones_telefono_clave_fkey, add constraint portal_revisiones_telefono_clave_fkey foreign key (telefono, clave) references public.portal_maquinas on delete restrict on update cascade;
create function public.cambiar_telefono(p_solicitud uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare q public.pqr; v text; n text; k integer;
begin
  if not privado.es_equipo() or not privado.puede('clientes') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into q from public.pqr where id = p_solicitud and clase = 'datos' and estado <> 'cerrada' for update;
  v := privado.tel(q.telefono); n := privado.tel(q.datos->>'telefono');
  if q.id is null or char_length(n) < 7 or n = v then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  -- Si el número nuevo ya es de otro cliente no se mezclan: eso lo decide una persona con «Clientes unidos»
  if exists (select 1 from public.portales where telefono = n) or exists (select 1 from public.portal_maquinas where telefono = n) or exists (select 1 from public.ordenes where privado.tel(telefono) = n) then raise exception 'telefono_ocupado' using errcode = 'P0001'; end if;
  update public.ordenes set telefono = n where privado.tel(telefono) = v; get diagnostics k = row_count;
  update public.visitas set telefono = n where privado.tel(telefono) = v;
  update public.pedidos set telefono = n where privado.tel(telefono) = v;
  update public.portales set telefono = n where telefono = v;
  update public.portal_cuentas set telefono = n where telefono = v;
  update public.portal_maquinas set telefono = n where telefono = v;
  update public.portal_flota set telefono = n where telefono = v;
  update public.portal_despues set telefono = n where telefono = v;
  update public.pqr set telefono = n where privado.tel(telefono) = v and portal_id is not null;
  update public.pqr set estado = 'cerrada', respuesta = 'Listo. Su teléfono quedó cambiado.', cerrada_en = now(), datos = datos || '{"aprobado": "si"}' where id = q.id;
  return k;
end $$;
revoke all on function public.cambiar_telefono(uuid) from public, anon;
grant execute on function public.cambiar_telefono(uuid) to authenticated;

-- ---------- La garantía se acaba en un mes: un solo aviso ----------
create function privado.garantia_termina() returns integer
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; k integer;
begin
  if privado.apagada('garantia_termina') then return 0; end if;
  with g as (
    select distinct on (o.id) o.id, privado.tel(o.telefono) t, ((o.entregada_en at time zone 'America/Bogota')::date + make_interval(months => (a.datos->>'meses')::int))::date fin
      from public.actas a join public.ordenes o on o.id = a.orden_id where a.tipo = 'garantia' and a.anulado_en is null and o.estado = 'entregado' and o.entregada_en is not null and a.datos->>'meses' ~ '^\d{1,2}$' order by o.id, a.creado_en desc
  ), n as (
    insert into privado.seguidos (clave) select 'garantia:' || g.id from g where g.fin between h and h + 30 and exists (select 1 from public.portales p join privado.avisos_cliente a on a.portal_id = p.id where p.telefono = g.t and p.activo) on conflict do nothing returning clave
  ), z as (insert into privado.por_avisar_cliente (telefono) select distinct g.t from g join n on n.clave = 'garantia:' || g.id returning 1)
  select count(*) into k from z;
  if k > 0 then perform privado.avisar(); end if;
  return k;
end $$;
select cron.schedule('garantia_termina', '30 14 * * 1-5', 'select privado.garantia_termina()');

revoke all on function privado.servicio_de(text), privado.avance(), privado.garantia_termina(), public.taller_vivo(), public.constancia_visita(text,text), public.fotos_avance(uuid,bigint), public.ver_prestado(uuid), public.mi_portal_mas(uuid), public.portal_extra(uuid,text,text,jsonb), public.aprobar_parte(uuid,uuid,integer[],integer[]), public.subir_flota(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.taller_vivo(), public.constancia_visita(text,text), public.fotos_avance(uuid,bigint), public.ver_prestado(uuid), public.mi_portal_mas(uuid), public.portal_extra(uuid,text,text,jsonb), public.aprobar_parte(uuid,uuid,integer[],integer[]), public.subir_flota(uuid,jsonb) to anon, authenticated;

-- La copia de cada noche también guarda lo nuevo, menos las fotos
do $$
declare d text := pg_get_functiondef('privado.respaldar()'::regprocedure); n text;
begin
  n := replace(d, '''public.portal_revisiones''', '''public.portal_revisiones'',''public.portal_despues'',''public.cotizaciones_extra'',''public.portal_prestados'',''public.portal_reparto'',''public.portal_flota''');
  if n = d then raise exception 'respaldar cambió: revise la migración'; end if;
  execute n;
end $$;
