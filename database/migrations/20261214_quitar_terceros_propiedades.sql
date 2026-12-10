BEGIN;

ALTER TABLE public.propiedades
  DROP COLUMN IF EXISTS propietario_id,
  DROP COLUMN IF EXISTS origen;

COMMIT;
