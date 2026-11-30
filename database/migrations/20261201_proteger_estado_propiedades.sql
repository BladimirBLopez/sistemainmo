BEGIN;

CREATE OR REPLACE FUNCTION public.propiedades_proteger() RETURNS trigger AS $f$
DECLARE hay_reserva boolean; hay_venta boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.reservas
                 WHERE propiedad_id = NEW.id AND estado = 'activa'),
         EXISTS (SELECT 1 FROM public.ventas
                 WHERE propiedad_id = NEW.id AND estado IN ('activa','completada'))
    INTO hay_reserva, hay_venta;

  IF NEW.estado_comercial IS DISTINCT FROM OLD.estado_comercial THEN
    IF NEW.estado_comercial = 'reservada' AND NOT hay_reserva THEN
      RAISE EXCEPTION 'reservada exige una reserva activa' USING ERRCODE = 'PG010';
    END IF;
    IF NEW.estado_comercial = 'vendida' AND NOT hay_venta THEN
      RAISE EXCEPTION 'vendida exige una venta vigente' USING ERRCODE = 'PG011';
    END IF;
    IF OLD.estado_comercial = 'reservada' AND hay_reserva THEN
      RAISE EXCEPTION 'cancela la reserva primero' USING ERRCODE = 'PG012';
    END IF;
    IF OLD.estado_comercial = 'vendida' AND hay_venta THEN
      RAISE EXCEPTION 'anula la venta primero' USING ERRCODE = 'PG013';
    END IF;
  END IF;

  IF (hay_reserva OR hay_venta) AND (
       NEW.precio IS DISTINCT FROM OLD.precio
    OR NEW.moneda IS DISTINCT FROM OLD.moneda
    OR NEW.tipo_operacion IS DISTINCT FROM OLD.tipo_operacion) THEN
    RAISE EXCEPTION 'precio, moneda y operacion bloqueados' USING ERRCODE = 'PG014';
  END IF;
  RETURN NEW;
END $f$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS propiedades_proteger_tg ON public.propiedades;
CREATE TRIGGER propiedades_proteger_tg BEFORE UPDATE ON public.propiedades
  FOR EACH ROW
  WHEN (OLD.estado_comercial IS DISTINCT FROM NEW.estado_comercial
     OR OLD.precio IS DISTINCT FROM NEW.precio
     OR OLD.moneda IS DISTINCT FROM NEW.moneda
     OR OLD.tipo_operacion IS DISTINCT FROM NEW.tipo_operacion)
  EXECUTE FUNCTION public.propiedades_proteger();

COMMIT;
