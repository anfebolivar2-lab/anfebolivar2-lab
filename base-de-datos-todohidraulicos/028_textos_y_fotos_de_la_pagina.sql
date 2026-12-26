-- La empresa cambia los textos y las fotos de su página desde el panel, sin tocar el programa.
-- Solo agrega: no cambia ni borra nada de lo que ya está guardado.
-- Para deshacer: drop function public.textos_pagina(); drop index public.fichas_web; y vuelva a crear ficha_clase (023). La página muestra otra vez lo original.

insert into privado.clases (tipo, quien, modulo, aviso) values ('textoweb', 'J', null, null), ('fotoweb', 'J', null, null);
-- Cada texto y cada foto tiene un solo renglón: lo anterior queda en el historial de cambios
create unique index fichas_web on public.fichas (tipo, titulo) where tipo in ('textoweb', 'fotoweb');
do $$
declare d text := pg_get_functiondef('privado.ficha_clase()'::regprocedure); n text;
begin
  n := replace(d, 'if new.tipo = ''avisoweb''', 'if new.tipo in (''textoweb'', ''fotoweb'') and (new.titulo ~ ''^[a-z][a-z0-9-]{1,59}$'' and case new.tipo
      when ''textoweb'' then jsonb_typeof(new.datos->''texto'') = ''string'' and char_length(trim(new.datos->>''texto'')) between 2 and 900 and char_length(coalesce(new.datos->>''dorado'', '''')) <= 120
      else new.datos->>''foto'' ~ ''^[0-9a-f-]{36}\.jpg$'' and char_length(coalesce(new.datos->>''que'', '''')) <= 120 end) is not true then raise exception ''web'' using errcode = ''23514''; end if;
  if new.tipo = ''avisoweb''');
  if n = d then raise exception 'ficha_clase cambió: revise la migración'; end if;
  execute n;
end $$;

-- Lo que lee la página: solo lo que está puesto, sin quién lo cambió ni cuándo
create function public.textos_pagina() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'textos', coalesce((select json_object_agg(titulo, json_build_object('t', datos->>'texto', 'd', datos->>'dorado')) from public.fichas where tipo = 'textoweb' and estado = 'activa'), '{}'),
    'fotos', coalesce((select json_object_agg(titulo, json_build_object('f', datos->>'foto', 'q', datos->>'que')) from public.fichas where tipo = 'fotoweb' and estado = 'activa'), '{}')) $$;
revoke all on function public.textos_pagina() from public;
grant execute on function public.textos_pagina() to anon, authenticated;
