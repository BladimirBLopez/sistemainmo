-- Movimientos de inversion desde el panel: el administrador
-- registra aportes, devoluciones y ganancias (antes solo se
-- podian ver). Anular deja el movimiento marcado, no lo borra.

BEGIN;

GRANT INSERT (inversion_id, tipo, monto, fecha, metodo, notas) ON public.inversion_movimientos TO inmo_comercial;
GRANT UPDATE (estado) ON public.inversion_movimientos TO inmo_comercial;

COMMIT;
