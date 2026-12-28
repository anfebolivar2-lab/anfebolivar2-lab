-- Recepción y ventas sin internet: el celular pone el número interno y la hora real, y lo sube después sin duplicar.
-- Para deshacer (no borra órdenes ni ventas): drop trigger ordenes_sin_red on public.ordenes; drop trigger movimientos_sin_red on public.movimientos; drop function privado.sin_red();
--   revoke insert (id, creada_en) on public.ordenes from authenticated; revoke insert (id, creado_en, grupo) on public.movimientos from authenticated;
--   alter table public.ordenes drop column subida_en; alter table public.movimientos drop column subido_en, drop column grupo;
alter table public.ordenes add column subida_en timestamptz;
-- grupo une los productos de una misma venta
alter table public.movimientos add column subido_en timestamptz, add column grupo uuid;
grant insert (id, creada_en) on public.ordenes to authenticated;
grant insert (id, creado_en, grupo) on public.movimientos to authenticated;

-- La hora que manda el celular vale si es de los últimos 30 días y no es futura. Siempre queda anotado cuándo subió
create function privado.sin_red() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'ordenes' then
    if new.creada_en < now() - interval '2 minutes' then new.subida_en := now(); end if;
    if new.creada_en > now() or new.creada_en < now() - interval '30 days' then new.creada_en := now(); end if;
  else
    if new.creado_en < now() - interval '2 minutes' then new.subido_en := clock_timestamp(); end if;
    if new.creado_en > clock_timestamp() or new.creado_en < now() - interval '30 days' then new.creado_en := clock_timestamp(); end if;
  end if;
  return new;
end $$;
revoke all on function privado.sin_red() from public;
create trigger ordenes_sin_red before insert on public.ordenes for each row execute function privado.sin_red();
create trigger movimientos_sin_red before insert on public.movimientos for each row execute function privado.sin_red();
