-- Chat de la página: hablar con una persona del equipo, nota al terminar y tope de uso de la IA.
-- Solo agrega. Las tablas quedan en el esquema privado: nadie las lee directo, solo por las funciones de abajo.
-- Para deshacer: drop function de las funciones public.chat_* y privado.chat_*; las tablas privado.charlas, charla_mensajes, charla_presentes, asistente_notas y asistente_uso pueden quedarse.
create table privado.charlas (
  id bigint generated always as identity primary key,
  llave uuid not null unique default gen_random_uuid(),
  nombre text not null check (length(nombre) between 2 and 60),
  huella text not null,
  creada_en timestamptz not null default now(),
  tomada_en timestamptz,
  cerrada_en timestamptz,
  atiende uuid references auth.users (id) on delete set null,
  visto_en timestamptz not null default now(),
  nota smallint check (nota between 1 and 5)
);
create index charlas_abiertas on privado.charlas (creada_en) where cerrada_en is null;
create table privado.charla_mensajes (
  id bigint generated always as identity primary key,
  charla_id bigint not null references privado.charlas (id) on delete cascade,
  cliente boolean not null,
  texto text not null check (length(texto) between 1 and 600),
  autor uuid,
  en timestamptz not null default now()
);
create index charla_mensajes_de on privado.charla_mensajes (charla_id, id);
-- Quién tiene el panel abierto y puede contestar ahora
create table privado.charla_presentes (persona_id uuid primary key references auth.users (id) on delete cascade, en timestamptz not null default now());
create table privado.asistente_notas (
  id bigint generated always as identity primary key,
  clase text not null check (clase in ('estrellas','util')),
  valor smallint not null check (valor between 0 and 5),
  tema text check (length(tema) <= 40),
  en timestamptz not null default now()
);
create table privado.asistente_uso (huella text not null, en timestamptz not null default now());
create index asistente_uso_en on privado.asistente_uso (en);
alter table privado.charlas enable row level security;
alter table privado.charla_mensajes enable row level security;
alter table privado.charla_presentes enable row level security;
alter table privado.asistente_notas enable row level security;
alter table privado.asistente_uso enable row level security;
revoke all on privado.charlas, privado.charla_mensajes, privado.charla_presentes, privado.asistente_notas, privado.asistente_uso from public, anon, authenticated;

create function privado.chat_huella() returns text
language sql stable set search_path = '' as $$
  select encode(extensions.digest(coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'sin'), 'sha256'), 'hex')
    from (select nullif(current_setting('request.headers', true), '')::json h) x $$;
create function privado.chat_hay_gente() returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from privado.charla_presentes where en > now() - interval '90 seconds') $$;
create function privado.chat_atiende() returns boolean
language sql stable security definer set search_path = '' as $$ select privado.es_equipo() and coalesce(privado.puede('clientes'), false) $$;
revoke all on function privado.chat_huella(), privado.chat_hay_gente(), privado.chat_atiende() from public;

-- ---------- Lo que usa el cliente ----------
create function public.chat_pedir(p_nombre text, p_mensaje text, p_autorizo boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare marca text := privado.chat_huella(); c privado.charlas;
begin
  if p_autorizo is not true then raise exception 'falta_autorizacion'; end if;
  if length(trim(coalesce(p_nombre, ''))) not between 2 and 60 or length(trim(coalesce(p_mensaje, ''))) not between 1 and 600 then raise exception 'datos_invalidos'; end if;
  if not privado.chat_hay_gente() then raise exception 'nadie'; end if;
  if (select count(*) from privado.charlas where huella = marca and creada_en > now() - interval '1 hour') >= 4
     or (select count(*) from privado.charlas where creada_en > now() - interval '1 hour') >= 40 then raise exception 'demasiadas_solicitudes'; end if;
  insert into privado.charlas (nombre, huella) values (trim(p_nombre), marca) returning * into c;
  insert into privado.charla_mensajes (charla_id, cliente, texto) values (c.id, true, trim(p_mensaje));
  return c.llave;
end $$;

-- El puesto en la fila cuenta solo a quienes siguen esperando con el chat abierto
create function public.chat_ver(p_llave uuid, p_desde bigint default 0) returns json
language plpgsql security definer set search_path = '' as $$
declare c privado.charlas; lugar integer; n integer; demora numeric;
begin
  update privado.charlas set visto_en = now() where llave = p_llave and creada_en > now() - interval '1 day' returning * into c;
  if not found then return null; end if;
  if c.tomada_en is null and c.cerrada_en is null then
    select count(*) + 1 into lugar from privado.charlas x where x.tomada_en is null and x.cerrada_en is null and x.id < c.id and x.visto_en > now() - interval '1 minute';
    select count(*), avg(e) into n, demora from (select extract(epoch from x.tomada_en - x.creada_en) e from privado.charlas x
      where x.tomada_en > now() - interval '30 days' order by x.id desc limit 20) y;
  end if;
  return json_build_object('estado', case when c.cerrada_en is not null then 'cerrada' when c.tomada_en is not null then 'activa' else 'espera' end,
    'puesto', lugar, 'espera', case when n >= 3 then round(demora * lugar) end, 'lleva', round(extract(epoch from now() - c.creada_en)),
    'hay', privado.chat_hay_gente(),
    'atiende', (select split_part(trim(coalesce(a.nombre, '')), ' ', 1) from auth.users u join privado.administradores a on a.correo = lower(u.email) where u.id = c.atiende),
    'mensajes', (select coalesce(json_agg(json_build_object('id', m.id, 'cliente', m.cliente, 'texto', m.texto) order by m.id), '[]')
      from (select * from privado.charla_mensajes m where m.charla_id = c.id and m.id > coalesce(p_desde, 0) order by m.id limit 200) m));
end $$;

create function public.chat_escribir(p_llave uuid, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
declare c privado.charlas;
begin
  if length(trim(coalesce(p_texto, ''))) not between 1 and 600 then raise exception 'datos_invalidos'; end if;
  select * into c from privado.charlas where llave = p_llave and cerrada_en is null and creada_en > now() - interval '1 day' for update;
  if not found then raise exception 'cerrada'; end if;
  if (select count(*) from privado.charla_mensajes where charla_id = c.id and cliente and en > now() - interval '1 minute') >= 12
     or (select count(*) from privado.charla_mensajes where charla_id = c.id) >= 400 then raise exception 'demasiadas_solicitudes'; end if;
  insert into privado.charla_mensajes (charla_id, cliente, texto) values (c.id, true, trim(p_texto));
end $$;

create function public.chat_terminar(p_llave uuid, p_nota integer default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update privado.charlas set cerrada_en = coalesce(cerrada_en, now()), nota = coalesce(nota, case when p_nota between 1 and 5 then p_nota end) where llave = p_llave;
end $$;

-- Estrellas y «me sirvió» del asistente: solo el número y el tema, nunca lo que escribió la persona
create function public.chat_calificar(p_clase text, p_valor integer, p_tema text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare marca text := privado.chat_huella();
begin
  if (p_clase = 'estrellas' and p_valor between 1 and 5 or p_clase = 'util' and p_valor in (0, 1)) is not true or p_tema !~ '^[a-z]{1,40}$' then raise exception 'datos_invalidos'; end if;
  if (select count(*) from privado.asistente_uso where huella = 'nota' || marca and en > now() - interval '1 hour') >= 20
     or (select count(*) from privado.asistente_notas where en > now() - interval '1 hour') >= 300 then return; end if;
  insert into privado.asistente_uso (huella) values ('nota' || marca);
  insert into privado.asistente_notas (clase, valor, tema) values (p_clase, p_valor, p_tema);
end $$;

-- Tope de la IA: por persona y por día, para que nadie gaste el crédito de todos
create function public.chat_permiso_ia(p_quien text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_quien !~ '^[0-9a-f]{64}$' or p_quien is null then return false; end if;
  delete from privado.asistente_uso where en < now() - interval '1 day';
  if (select count(*) from privado.asistente_uso where huella = p_quien and en > now() - interval '1 hour') >= 25
     or (select count(*) from privado.asistente_uso where huella !~ '^nota') >= 600 then return false; end if;
  insert into privado.asistente_uso (huella) values (p_quien);
  return true;
end $$;

-- ---------- Lo que usa el panel ----------
create function public.chat_panel(p_disponible boolean default true) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.chat_atiende() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_disponible then insert into privado.charla_presentes (persona_id) values (auth.uid()) on conflict (persona_id) do update set en = now();
  else delete from privado.charla_presentes where persona_id = auth.uid(); end if;
  return json_build_object(
    'charlas', (select coalesce(json_agg(json_build_object('id', c.id, 'nombre', c.nombre, 'creada_en', c.creada_en, 'tomada_en', c.tomada_en, 'cerrada_en', c.cerrada_en, 'atiende', c.atiende, 'nota', c.nota,
        'conectado', c.visto_en > now() - interval '1 minute', 'ultimo', (select json_build_object('id', m.id, 'cliente', m.cliente, 'texto', left(m.texto, 120)) from privado.charla_mensajes m where m.charla_id = c.id order by m.id desc limit 1)) order by c.id desc), '[]')
      from (select * from privado.charlas where cerrada_en is null or cerrada_en > now() - interval '7 days' order by (cerrada_en is null) desc, id desc limit 60) c),
    'notas', (select json_build_object('n', count(*), 'promedio', round(avg(valor), 1)) from (select valor from privado.asistente_notas where clase = 'estrellas' and en > now() - interval '90 days'
      union all select nota from privado.charlas where nota is not null and creada_en > now() - interval '90 days') x),
    'util', (select json_build_object('si', count(*) filter (where valor = 1), 'no', count(*) filter (where valor = 0)) from privado.asistente_notas where clase = 'util' and en > now() - interval '90 days'),
    'ia_hoy', (select count(*) from privado.asistente_uso where huella !~ '^nota'));
end $$;

create function public.chat_leer(p_id bigint, p_desde bigint default 0) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.chat_atiende() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return (select coalesce(json_agg(json_build_object('id', m.id, 'cliente', m.cliente, 'texto', m.texto, 'autor', m.autor, 'en', m.en) order by m.id), '[]') from privado.charla_mensajes m where m.charla_id = p_id and m.id > coalesce(p_desde, 0));
end $$;

create function public.chat_responder(p_id bigint, p_texto text default null, p_cerrar boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare c privado.charlas;
begin
  if not privado.chat_atiende() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into c from privado.charlas where id = p_id for update;
  if not found then raise exception 'no_existe'; end if;
  if c.cerrada_en is not null then raise exception 'cerrada'; end if;
  -- El primero que la toma se queda con ella. Administración sí puede entrar a cualquiera
  if c.atiende is not null and c.atiende <> auth.uid() and privado.rol() <> 'administrador' then raise exception 'otra_persona'; end if;
  update privado.charlas set atiende = case when atiende is null then auth.uid() else atiende end, tomada_en = coalesce(tomada_en, now()), cerrada_en = case when p_cerrar then now() end where id = p_id;
  if nullif(trim(p_texto), '') is not null then insert into privado.charla_mensajes (charla_id, cliente, texto, autor) values (p_id, false, trim(p_texto), auth.uid()); end if;
end $$;

revoke all on function public.chat_pedir(text,text,boolean), public.chat_ver(uuid,bigint), public.chat_escribir(uuid,text), public.chat_terminar(uuid,integer), public.chat_calificar(text,integer,text), public.chat_permiso_ia(text),
  public.chat_panel(boolean), public.chat_leer(bigint,bigint), public.chat_responder(bigint,text,boolean) from public, anon, authenticated;
grant execute on function public.chat_pedir(text,text,boolean), public.chat_ver(uuid,bigint), public.chat_escribir(uuid,text), public.chat_terminar(uuid,integer), public.chat_calificar(text,integer,text), public.chat_permiso_ia(text) to anon, authenticated;
grant execute on function public.chat_panel(boolean), public.chat_leer(bigint,bigint), public.chat_responder(bigint,text,boolean) to authenticated;
