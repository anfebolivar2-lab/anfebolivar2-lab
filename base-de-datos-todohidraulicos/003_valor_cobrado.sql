-- Valor cobrado al cliente en pesos (opcional), para el tablero
alter table public.ordenes add column valor numeric(12,0) check (valor >= 0);
grant update (valor) on public.ordenes to authenticated;
