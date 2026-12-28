-- Controles y listas, tareas automáticas y avisos de la página.
-- Cada clase nueva de ficha es un renglón de privado.clases: dice quién la usa y qué permiso necesita.
-- Para deshacer (no borra lo anotado): select cron.unschedule('automatizar'); drop function public.novedades_pagina(), privado.automatizar();
--   drop trigger fichas_z_clase on public.fichas; drop policy fichas_personal on public.fichas; y vuelva a crear escribe_ficha, ve_ficha, permiso_ficha (017 y 015),
--   ficha_propia, fichas_crear y recordar (015). La tabla privado.clases y la regla fichas_clase pueden quedarse.
create table privado.clases (
  tipo text primary key check (tipo ~ '^[a-z]{3,30}$'),
  -- J administración · O oficina · L escribe la oficina y leen todos · T todos · M cada quien pide lo suyo · E la escribe administración y la ve ese empleado · P personal · S solo el servidor · vacío: clases de antes, con sus propias reglas
  quien text check (quien in ('J','O','L','T','M','E','P','S')),
  modulo text check (modulo in ('visitas','equipos','clientes','dinero','inventario','pedidos','gastos','cifras')),
  aviso integer check (aviso between 0 and 90)
);
alter table privado.clases enable row level security;
revoke all on privado.clases from public, anon, authenticated;
insert into privado.clases (tipo) select unnest(array['proveedor','compra','herramienta','preventivo','contrato','turno','curso','espera','meta','compatible','caja',
  'torno','pieza','labor','plantilla','plano','kit','apartado','lote','porpagar','plan','credito','vehiculo','tarea','anticipo','dotacion','charla','accidente','jornada','tarifa']);
insert into privado.clases (tipo, quien, modulo, aviso) values
  ('trasladosede', 'T', 'equipos', null), ('equipotaller', 'O', 'equipos', 7), ('codigofalla', 'T', 'equipos', null), ('temperatura', 'T', 'equipos', null),
  ('analisisaceite', 'T', 'equipos', null), ('caudal', 'T', 'equipos', null), ('causafalla', 'T', 'equipos', null), ('retrabajo', 'T', 'equipos', null),
  ('soldadura', 'T', 'equipos', null), ('cromado', 'T', 'equipos', null), ('manguera', 'T', 'equipos', null), ('consumible', 'T', 'equipos', null),
  ('prestamoequipo', 'O', 'equipos', 1), ('lavado', 'T', 'equipos', null), ('secado', 'T', 'equipos', null), ('pintura', 'T', 'equipos', null),
  ('sobrante', 'T', 'equipos', null), ('izaje', 'T', 'equipos', null), ('reserva', 'T', 'equipos', null), ('limpieza', 'T', null, null),
  ('calibracion', 'O', 'equipos', 30), ('noconforme', 'T', 'equipos', null), ('mejora', 'O', null, 3), ('auditoria', 'O', null, null),
  ('documento', 'L', null, 15), ('extintor', 'T', null, 15), ('simulacro', 'L', null, null), ('epptarea', 'L', null, null),
  ('riesgo', 'L', null, null), ('comite', 'L', null, 3), ('bloqueo', 'T', null, null), ('eslinga', 'T', null, 7),
  ('aseo', 'T', null, null), ('residuo', 'O', null, null), ('fumigacion', 'O', null, 7), ('hojaseguridad', 'L', null, null),
  ('solicitud', 'M', null, null), ('pidecompra', 'M', null, null), ('idea', 'M', null, null), ('reintegro', 'M', null, null),
  ('reconocimiento', 'T', null, null), ('sabe', 'L', null, null), ('cumple', 'L', null, 1), ('emergencia', 'J', null, null),
  ('talla', 'O', null, null), ('fincontrato', 'J', null, 35), ('examen', 'J', null, 15), ('compensa', 'E', null, null),
  ('aprender', 'E', null, 7), ('sena', 'O', null, 15), ('contratista', 'O', null, 7), ('vacante', 'J', null, null),
  ('evaluacion', 'E', null, null), ('reunion', 'L', null, null), ('emergenciaturno', 'L', null, null), ('oportunidad', 'O', 'clientes', 0),
  ('llamada', 'O', null, 0), ('contacto', 'O', 'clientes', null), ('ingresoobra', 'L', null, null), ('segundavisita', 'O', 'visitas', 2),
  ('licitacion', 'J', null, 7), ('ordencompra', 'O', 'dinero', null), ('frase', 'L', null, null), ('mensajewa', 'O', null, null),
  ('perdida', 'O', null, null), ('vale', 'O', 'dinero', null), ('alquiler', 'O', 'dinero', 1), ('muestra', 'O', null, null),
  ('regalo', 'O', null, null), ('obra', 'O', null, 2), ('competencia', 'J', null, null), ('publicacion', 'O', null, 0),
  ('datopersonal', 'J', null, 5), ('visitante', 'T', null, null), ('equivalente', 'L', 'inventario', null), ('devproveedor', 'O', 'inventario', 1),
  ('garantiarep', 'O', 'inventario', 10), ('nucleo', 'O', 'inventario', 2), ('danado', 'O', 'inventario', null), ('guia', 'O', 'inventario', 0),
  ('reciclaje', 'O', 'gastos', null), ('califica', 'O', 'inventario', null), ('condicion', 'O', 'inventario', null), ('contratoprov', 'J', null, 30),
  ('prontopago', 'O', 'dinero', 3), ('importacion', 'J', null, 1), ('consigna', 'O', 'inventario', null), ('corte', 'T', 'inventario', null),
  ('anticipoprov', 'O', 'dinero', 1), ('gastofijo', 'J', 'gastos', null), ('impuesto', 'O', 'dinero', 8), ('promesa', 'O', 'dinero', 0),
  ('cheque', 'O', 'dinero', 0), ('prestamo', 'J', 'dinero', 3), ('desgaste', 'J', null, null), ('socio', 'J', null, null),
  ('seguro', 'J', null, 30), ('arriendo', 'J', null, 60), ('donacion', 'J', null, null), ('viaje', 'O', 'gastos', null),
  ('gasolina', 'T', null, null), ('multa', 'O', 'gastos', null), ('camioneta', 'T', null, null), ('llanta', 'O', 'gastos', 7),
  ('hotel', 'L', null, null), ('telefonoayuda', 'L', null, null), ('avisoweb', 'J', null, null), ('recordatorio', 'P', null, null)
  , ('enviado', 'O', null, null), ('regla', 'J', null, null), ('bitacora', 'S', null, null);
alter table public.fichas drop constraint fichas_tipo_check;
alter table public.fichas add constraint fichas_clase foreign key (tipo) references privado.clases (tipo);

create or replace function privado.escribe_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case (select c.quien from privado.clases c where c.tipo = t)
    when 'S' then false
    when 'P' then privado.rol() is not null
    when 'T' then privado.rol() is not null
    when 'O' then privado.rol() in ('administrador','recepcion')
    when 'L' then privado.rol() in ('administrador','recepcion')
    else privado.rol() = 'administrador'
      or (privado.rol() = 'recepcion' and t in ('proveedor','compra','herramienta','preventivo','contrato','espera','compatible','caja','torno','pieza','labor','plantilla','plano','kit','apartado','lote','porpagar','plan','credito','vehiculo','tarea','charla'))
      or (privado.rol() = 'tecnico' and t = 'pieza') end, false) $$;
create or replace function privado.ve_ficha(t text, persona uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(privado.escribe_ficha(t) or (privado.rol() is not null and case (select c.quien from privado.clases c where c.tipo = t)
    when 'L' then true
    when 'M' then persona = auth.uid()
    when 'E' then persona = auth.uid()
    when 'S' then privado.rol() = 'administrador'
    when 'J' then false
    else (t = 'tarifa' and privado.rol() = 'recepcion') or t in ('herramienta','compatible','plantilla','plano','kit','charla')
      or (t in ('turno','curso','torno','labor','tarea','anticipo','dotacion','accidente','jornada') and persona = auth.uid()) end), false) $$;
create or replace function privado.permiso_ficha(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when t in ('proveedor','compra','herramienta','compatible','kit','apartado','lote','tarifa') then privado.puede('inventario')
    when t in ('preventivo','contrato','espera','torno','pieza','labor','plantilla','plano') then privado.puede('equipos')
    when t in ('porpagar','plan','credito') then privado.puede('dinero')
    when t in ('caja','vehiculo') then privado.puede('gastos') when t = 'meta' then privado.puede('cifras')
    else coalesce((select privado.puede(c.modulo) from privado.clases c where c.tipo = t and c.modulo is not null), true) end $$;
create function privado.quien_ficha(t text) returns text
language sql stable security definer set search_path = '' as $$ select c.quien from privado.clases c where c.tipo = t $$;
revoke all on function privado.quien_ficha(text) from public;
grant execute on function privado.quien_ficha(text) to authenticated;

-- Lo personal es solo de su dueño, ni administración lo ve
create policy fichas_personal on public.fichas as restrictive for all to authenticated
  using (privado.quien_ficha(tipo) is distinct from 'P' or persona_id = (select auth.uid()))
  with check (privado.quien_ficha(tipo) is distinct from 'P' or persona_id = (select auth.uid()));
drop policy fichas_crear on public.fichas;
create policy fichas_crear on public.fichas for insert to authenticated with check (
  case when tipo in ('jornada','accidente') or privado.quien_ficha(tipo) = 'M' then (select privado.rol()) is not null and persona_id = (select auth.uid()) else privado.escribe_ficha(tipo) end);

-- Un empleado puede pedir (clase M), pero no aprobarse a sí mismo
do $$
declare d text := pg_get_functiondef('privado.ficha_propia()'::regprocedure); n text;
begin
  n := replace(d, 'if new.tipo <> ''accidente'' then', 'if new.tipo <> ''accidente'' and privado.quien_ficha(new.tipo) is distinct from ''M'' then');
  if n = d then raise exception 'ficha_propia cambió: revise la migración'; end if;
  execute n;
end $$;
create function privado.ficha_clase() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q text := privado.quien_ficha(new.tipo);
begin
  if auth.uid() is null then return new; end if;
  if q = 'S' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if q = 'M' and tg_op = 'INSERT' then new.datos := new.datos - array['como','respuesta','cuando','auto']; end if;
  if new.tipo = 'gastofijo' and new.estado = 'activa' and (jsonb_typeof(new.datos->'valor') = 'number' and (new.datos->>'valor')::numeric between 1 and 999999999 and (new.datos->>'valor')::numeric = round((new.datos->>'valor')::numeric)
      and new.datos->>'categoria' in ('combustible','peajes','viaticos','repuestos','herramienta','nomina','arriendo','servicios','otro')
      and new.datos->>'medio' in ('efectivo','transferencia','nequi','tarjeta','otro') and jsonb_typeof(new.datos->'dia') = 'number' and (new.datos->>'dia')::numeric in (select generate_series(1, 31))
      and new.hasta >= (now() at time zone 'America/Bogota')::date - 31) is not true then raise exception 'gastofijo' using errcode = '23514'; end if;
  if new.tipo = 'avisoweb' and new.estado = 'activa' and (new.fecha is not null and new.hasta is not null and char_length(new.datos->>'texto') between 2 and 800
      and new.datos->>'clase' in ('Aviso','Promoción','Horario especial','Noticia')) is not true then raise exception 'avisoweb' using errcode = '23514'; end if;
  return new;
end $$;
revoke all on function privado.ficha_clase() from public;
create trigger fichas_z_clase before insert or update on public.fichas for each row execute function privado.ficha_clase();

-- ---------- Lo que el sistema hace solo cada mañana. Solo agrega renglones: no borra, no paga y no escribe a clientes ----------
create function privado.apagada(k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fichas where tipo = 'regla' and titulo = k and estado = 'activa' and datos->>'activa' = 'false') $$;
create function privado.automatizar() returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date; f record; s date; m date; g integer := 0; c integer := 0;
begin
  if not privado.apagada('gastos') then
    for f in select * from public.fichas where tipo = 'gastofijo' and estado = 'activa' and hasta <= h for update loop
      s := f.hasta;
      while s <= h loop
        insert into public.gastos (fecha, categoria, valor, medio, nota, creado_por) values (s, f.datos->>'categoria', (f.datos->>'valor')::numeric, f.datos->>'medio', left('Gasto fijo: ' || f.titulo, 200), f.creado_por);
        g := g + 1;
        m := (date_trunc('month', s) + interval '1 month')::date;
        s := m + least((f.datos->>'dia')::integer, extract(day from m + interval '1 month' - interval '1 day')::integer) - 1;
      end loop;
      update public.fichas set hasta = s, datos = datos || jsonb_build_object('ultimo', h) where id = f.id;
    end loop;
  end if;
  if not privado.apagada('compras') then
    insert into public.fichas (tipo, titulo, fecha, datos)
      select 'pidecompra', left(concat_ws(' · ', p.nombre, p.marca), 120), h, jsonb_build_object('producto_id', p.id, 'cantidad', greatest(p.minimo * 2 - p.existencia, 1), 'para', 'Inventario: quedan ' || trim_scale(p.existencia) || ' y el mínimo es ' || trim_scale(p.minimo), 'auto', true)
        from public.productos p where p.activo and p.minimo > 0 and p.existencia <= p.minimo
         and not exists (select 1 from public.fichas x where x.tipo = 'pidecompra' and x.datos->>'producto_id' = p.id::text and (x.estado = 'activa' or x.fecha > h - 15))
         and not exists (select 1 from public.fichas x where x.tipo = 'compra' and x.estado = 'activa' and x.datos->'items' @> jsonb_build_array(jsonb_build_object('p', p.id)))
       order by p.existencia / p.minimo, p.nombre limit 40;
    get diagnostics c = row_count;
  end if;
  if g + c > 0 then insert into public.fichas (tipo, titulo, fecha, datos) values ('bitacora', 'Tareas automáticas', h, jsonb_build_object('gastos', g, 'compras', c)); end if;
end $$;
-- El aviso de la mañana también mira las listas nuevas
create or replace function privado.recordar() returns void
language plpgsql security definer set search_path = '' as $$
declare h date := (now() at time zone 'America/Bogota')::date;
begin
  if privado.apagada('avisos') then return; end if;
  if exists (select 1 from public.visitas where estado = 'confirmada' and fecha = h + 1)
     or exists (select 1 from public.fichas where estado = 'activa' and ((tipo = 'preventivo' and fecha <= h + 3) or (tipo in ('contrato','curso','vehiculo','lote') and hasta between h and h + 7) or (tipo in ('porpagar','plan') and hasta <= h + 2) or (tipo = 'herramienta' and datos->>'tiene' is not null and hasta < h)))
     or exists (select 1 from public.fichas x join privado.clases k on k.tipo = x.tipo where x.estado = 'activa' and k.aviso is not null and x.hasta between h - 3 and h + k.aviso) then
    insert into privado.por_avisar (clase) values ('pendientes'); perform privado.avisar();
  end if;
end $$;
revoke all on function privado.apagada(text), privado.automatizar() from public, anon, authenticated;
-- 6:00 a. m. de Colombia, todos los días
select cron.schedule('automatizar', '0 11 * * *', 'select privado.automatizar()');

-- Avisos y promociones que se ven en la página: aparecen y se quitan solos según la fecha
create function public.novedades_pagina() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('clase', x.datos->>'clase', 'titulo', x.titulo, 'texto', x.datos->>'texto', 'hasta', x.hasta) order by x.fecha desc, x.creado_en desc), '[]')
    from (select * from public.fichas where tipo = 'avisoweb' and estado = 'activa' and (now() at time zone 'America/Bogota')::date between fecha and hasta order by fecha desc, creado_en desc limit 5) x $$;
revoke all on function public.novedades_pagina() from public;
grant execute on function public.novedades_pagina() to anon, authenticated;
