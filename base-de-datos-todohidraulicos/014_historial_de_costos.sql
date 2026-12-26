-- El historial de cambios dice de qué producto es cada cambio de precio o costo. Antes quedaba sin nombre.
-- Para deshacer: volver a crear privado.auditar() como está en 009.
create or replace function privado.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end; n jsonb := to_jsonb(new); x jsonb; y jsonb;
begin
  select jsonb_object_agg(k.key, a->k.key), jsonb_object_agg(k.key, k.value) into x, y
    from jsonb_each(n) k where k.value is distinct from a->k.key and k.key not in ('actualizada_en','existencia','enlace','creado_en');
  if y is not null then
    insert into public.cambios (quien, tabla, cual, antes, despues)
      values (auth.uid(), tg_table_name, left(case when tg_table_name = 'productos_precios'
        then (select concat_ws(' · ', p.nombre, p.marca, p.codigo) from public.productos p where p.id = (n->>'producto_id')::uuid)
        else concat_ws(' · ', coalesce(n->>'numero', n->>'codigo'), coalesce(n->>'nombre', n->>'titulo', n->>'cliente', n->>'correo')) end, 200), x, y);
  end if;
  return null;
end $$;
