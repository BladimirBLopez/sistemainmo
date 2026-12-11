-- Permite eliminar una propiedad completa (con sus operaciones).
-- La validación diferida se salta si la propiedad ya no existe.

BEGIN;

CREATE OR REPLACE FUNCTION
public.propiedad_operaciones_validar_sincronizar()
RETURNS trigger AS $$
DECLARE
  v_propiedad_id bigint;
  v_tipo text;
  v_precio numeric;
  v_moneda text;
BEGIN

  IF TG_OP = 'UPDATE' THEN
    IF OLD.propiedad_id IS DISTINCT FROM NEW.propiedad_id THEN
      RAISE EXCEPTION
        'No se permite trasladar operaciones entre propiedades'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_propiedad_id := OLD.propiedad_id;
  ELSE
    v_propiedad_id := NEW.propiedad_id;
  END IF;


  -- Si la propiedad completa fue eliminada, no hay nada que validar.
  IF TG_OP = 'DELETE' AND NOT EXISTS (
    SELECT 1 FROM public.propiedades WHERE id = v_propiedad_id
  ) THEN
    RETURN NULL;
  END IF;


  -- No modificar operaciones durante reservas o ventas vigentes.
  IF EXISTS (
    SELECT 1
    FROM public.reservas
    WHERE propiedad_id = v_propiedad_id
      AND estado = 'activa'
  )
  OR EXISTS (
    SELECT 1
    FROM public.ventas
    WHERE propiedad_id = v_propiedad_id
      AND estado IN ('activa', 'completada')
  ) THEN

    RAISE EXCEPTION
      'Las operaciones están bloqueadas por una reserva o venta vigente'
      USING ERRCODE = 'PG014';

  END IF;


  -- Recuperar la operación principal definitiva.
  SELECT
    tipo_operacion,
    precio,
    moneda
  INTO
    v_tipo,
    v_precio,
    v_moneda
  FROM public.propiedad_operaciones
  WHERE propiedad_id = v_propiedad_id
    AND es_principal = true
    AND activa = true;


  IF NOT FOUND THEN
    RAISE EXCEPTION
      'Cada propiedad debe tener una operación principal activa'
      USING ERRCODE = '23514';
  END IF;


  -- Mantener compatibilidad con el sistema existente.
  UPDATE public.propiedades
  SET
    tipo_operacion = v_tipo,
    precio = v_precio,
    moneda = v_moneda,
    actualizado_en = NOW()
  WHERE id = v_propiedad_id
    AND (
      tipo_operacion IS DISTINCT FROM v_tipo
      OR precio IS DISTINCT FROM v_precio
      OR moneda IS DISTINCT FROM v_moneda
    );

  RETURN NULL;

END;
$$ LANGUAGE plpgsql;

COMMIT;
