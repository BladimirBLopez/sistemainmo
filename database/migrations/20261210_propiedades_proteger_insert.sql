BEGIN;

CREATE OR REPLACE FUNCTION public.propiedades_proteger_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
BEGIN
  IF NEW.estado_comercial IN ('reservada', 'vendida') THEN
    RAISE EXCEPTION 'una propiedad nueva no puede nacer reservada ni vendida'
      USING ERRCODE = 'PG015';
  END IF;
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS propiedades_proteger_insert_tg ON public.propiedades;
CREATE TRIGGER propiedades_proteger_insert_tg
  BEFORE INSERT ON public.propiedades
  FOR EACH ROW
  EXECUTE FUNCTION public.propiedades_proteger_insert();

COMMIT;
