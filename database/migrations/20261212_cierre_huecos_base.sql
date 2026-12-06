BEGIN;

ALTER TABLE public.marketing_campanas ADD COLUMN IF NOT EXISTS codigo_utm character varying(60);

CREATE OR REPLACE FUNCTION public.propiedad_operaciones_proteger()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_propiedad_ids BIGINT[];
  v_lock_id BIGINT;
  hay_reserva BOOLEAN := FALSE;
  hay_venta BOOLEAN := FALSE;
  cambio_protegido BOOLEAN := FALSE;
BEGIN

  IF TG_OP = 'DELETE' THEN

    IF OLD.tipo_operacion <> 'venta' THEN
      RETURN OLD;
    END IF;

    v_propiedad_ids := ARRAY[OLD.propiedad_id];

  ELSE

    IF OLD.tipo_operacion <> 'venta'
       AND NEW.tipo_operacion <> 'venta' THEN
      RETURN NEW;
    END IF;

    cambio_protegido :=
         OLD.propiedad_id IS DISTINCT FROM NEW.propiedad_id
      OR OLD.tipo_operacion IS DISTINCT FROM NEW.tipo_operacion
      OR OLD.precio IS DISTINCT FROM NEW.precio
      OR OLD.moneda IS DISTINCT FROM NEW.moneda
      OR OLD.activa IS DISTINCT FROM NEW.activa
      OR OLD.es_principal IS DISTINCT FROM NEW.es_principal;

    IF NOT cambio_protegido THEN
      RETURN NEW;
    END IF;

    v_propiedad_ids := ARRAY[
      OLD.propiedad_id,
      NEW.propiedad_id
    ];

  END IF;


  -- Bloquear las propiedades en orden para reducir
  -- el riesgo de interbloqueos entre transacciones.

  FOR v_lock_id IN
    SELECT p.id
    FROM public.propiedades p
    WHERE p.id = ANY(v_propiedad_ids)
    ORDER BY p.id
    FOR UPDATE
  LOOP
    NULL;
  END LOOP;


  -- Comprobar reservas y ventas vigentes.

  SELECT
    EXISTS (
      SELECT 1
      FROM public.reservas
      WHERE propiedad_id = ANY(v_propiedad_ids)
        AND estado = 'activa'
    ),
    EXISTS (
      SELECT 1
      FROM public.ventas
      WHERE propiedad_id = ANY(v_propiedad_ids)
        AND estado IN ('activa','completada')
    )
  INTO hay_reserva, hay_venta;


  IF hay_reserva OR hay_venta THEN
    RAISE EXCEPTION
      'Operación de venta bloqueada: existe una reserva activa o venta vigente'
      USING ERRCODE = 'PG014';
  END IF;


  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;

END;
$function$;

DROP TRIGGER IF EXISTS propiedad_operaciones_proteger_tg ON propiedad_operaciones;
CREATE TRIGGER propiedad_operaciones_proteger_tg BEFORE DELETE OR UPDATE ON public.propiedad_operaciones FOR EACH ROW EXECUTE FUNCTION propiedad_operaciones_proteger();

CREATE UNIQUE INDEX IF NOT EXISTS marketing_campanas_codigo_utm_uq ON public.marketing_campanas USING btree (lower((codigo_utm)::text)) WHERE (codigo_utm IS NOT NULL);

CREATE INDEX IF NOT EXISTS propiedad_operaciones_filtro_idx ON public.propiedad_operaciones USING btree (tipo_operacion, moneda, precio) WHERE activa;

CREATE UNIQUE INDEX IF NOT EXISTS propiedad_operaciones_principal_idx ON public.propiedad_operaciones USING btree (propiedad_id) WHERE es_principal;

COMMIT;
