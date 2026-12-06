BEGIN;

-- Duplica propiedad_operaciones_principal_idx (el que existe en produccion).
DROP INDEX IF EXISTS public.propiedad_operaciones_unica_principal_idx;

-- No existe en produccion.
DROP INDEX IF EXISTS public.propiedad_operaciones_activas_idx;

COMMIT;
