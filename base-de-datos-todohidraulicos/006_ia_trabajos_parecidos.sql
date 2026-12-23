-- IA incluida en Supabase (gte-small): guarda el «significado» de cada falla para encontrar trabajos parecidos.
-- Para deshacer: drop function public.trabajos_parecidos, public.huellas_pendientes; drop table public.huellas;
create extension if not exists vector with schema extensions;
create table public.huellas (
  orden_id uuid primary key references public.ordenes (id),
  texto_md5 text not null,
  vector extensions.vector(384) not null
);
alter table public.huellas enable row level security;
revoke all on public.huellas from anon, authenticated;
grant select on public.huellas to authenticated;
-- Cada quien ve solo las de las órdenes que ya puede ver
create policy huellas_ver on public.huellas for select to authenticated
  using (exists (select 1 from public.ordenes o where o.id = orden_id));

create function public.huellas_pendientes(p_tope int) returns table (id uuid, texto text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select o.id, left(o.falla, 500), count(*) over ()
    from public.ordenes o left join public.huellas h on h.orden_id = o.id
   where coalesce(o.diagnostico, o.solucion) is not null and o.falla <> ''
     and (h.orden_id is null or h.texto_md5 <> md5(left(o.falla, 500)))
   order by o.numero desc limit least(greatest(p_tope, 0), 5)
$$;
create function public.trabajos_parecidos(p_vector text) returns table (id uuid, cercania real)
language sql stable security invoker set search_path = '' as $$
  select o.id, (1 - (h.vector operator(extensions.<=>) p_vector::extensions.vector(384)))::real
    from public.huellas h join public.ordenes o on o.id = h.orden_id
   where coalesce(o.diagnostico, o.solucion) is not null
   order by h.vector operator(extensions.<=>) p_vector::extensions.vector(384) limit 3
$$;
revoke all on function public.huellas_pendientes(int), public.trabajos_parecidos(text) from public, anon;
grant execute on function public.huellas_pendientes(int), public.trabajos_parecidos(text) to authenticated;
