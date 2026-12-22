-- Modelo y ubicación del equipo dentro del taller
alter table public.ordenes add column modelo text check (char_length(modelo) <= 80), add column ubicacion text check (char_length(ubicacion) <= 80);
grant insert (modelo, ubicacion) on public.ordenes to authenticated;
grant update (ubicacion) on public.ordenes to authenticated;

-- Fotos de los equipos: carpeta privada, solo JPG de hasta 2 MB; solo el equipo de trabajo las sube y las ve
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('equipos', 'equipos', false, 2097152, array['image/jpeg']);
create policy equipos_ver on storage.objects for select to authenticated using (bucket_id = 'equipos' and (select privado.es_equipo()));
create policy equipos_subir on storage.objects for insert to authenticated with check (
  bucket_id = 'equipos' and (select privado.es_equipo())
  and exists (select 1 from public.ordenes o where o.id::text = (storage.foldername(name))[1]));
