BEGIN;

-- =====================================================
-- 1. DETALLES DINAMICOS DEL INMUEBLE
-- =====================================================

ALTER TABLE public.propiedades
ADD COLUMN IF NOT EXISTS detalle_dinamico
jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.propiedades'::regclass
      AND conname = 'propiedades_detalle_dinamico_objeto_ck'
  ) THEN
    ALTER TABLE public.propiedades
    ADD CONSTRAINT propiedades_detalle_dinamico_objeto_ck
    CHECK (jsonb_typeof(detalle_dinamico) = 'object');
  END IF;
END $$;


-- =====================================================
-- 2. OPERACIONES COMERCIALES POR PROPIEDAD
-- =====================================================

CREATE TABLE IF NOT EXISTS public.propiedad_operaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  propiedad_id bigint NOT NULL
    REFERENCES public.propiedades(id) ON DELETE RESTRICT,

  tipo_operacion text NOT NULL
    CHECK (tipo_operacion IN (
      'venta',
      'alquiler',
      'anticretico'
    )),

  precio numeric NOT NULL
    CHECK (precio > 0 AND precio <= 999999999999),

  moneda text NOT NULL
    CHECK (moneda IN ('BOB', 'USD')),

  es_principal boolean NOT NULL DEFAULT false,

  activa boolean NOT NULL DEFAULT true,

  condiciones jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(condiciones) = 'object'),

  creado_en timestamptz NOT NULL DEFAULT NOW(),

  actualizado_en timestamptz NOT NULL DEFAULT NOW(),

  CONSTRAINT propiedad_operaciones_unica_tipo
    UNIQUE (propiedad_id, tipo_operacion),

  CONSTRAINT propiedad_operaciones_principal_activa_ck
    CHECK (NOT es_principal OR activa)
);


-- Una sola operación principal por inmueble.
CREATE UNIQUE INDEX IF NOT EXISTS
  propiedad_operaciones_unica_principal_idx
ON public.propiedad_operaciones (propiedad_id)
WHERE es_principal;


-- Consultas de operaciones activas.
CREATE INDEX IF NOT EXISTS
  propiedad_operaciones_activas_idx
ON public.propiedad_operaciones (
  tipo_operacion,
  propiedad_id
)
WHERE activa;


-- =====================================================
-- 3. MIGRAR OPERACIONES EXISTENTES
-- =====================================================

INSERT INTO public.propiedad_operaciones (
  propiedad_id,
  tipo_operacion,
  precio,
  moneda,
  es_principal,
  activa,
  condiciones
)
SELECT
  p.id,
  p.tipo_operacion,
  p.precio,
  p.moneda,
  true,
  true,
  '{}'::jsonb
FROM public.propiedades p
WHERE p.tipo_operacion IN (
  'venta',
  'alquiler',
  'anticretico'
)
ON CONFLICT (propiedad_id, tipo_operacion)
DO NOTHING;


-- Verificar que todos los inmuebles tengan
-- exactamente una operación principal.
DO $$
DECLARE
  faltantes bigint;
BEGIN
  SELECT COUNT(*)
  INTO faltantes
  FROM public.propiedades p
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.propiedad_operaciones po
    WHERE po.propiedad_id = p.id
      AND po.es_principal = true
      AND po.activa = true
  );

  IF faltantes > 0 THEN
    RAISE EXCEPTION
      'Migración detenida: % propiedades sin operación principal.',
      faltantes;
  END IF;
END $$;


-- =====================================================
-- 4. INTEGRIDAD Y SINCRONIZACION DE OPERACION PRINCIPAL
-- =====================================================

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


-- Validación diferida: permite cambiar la operación principal
-- dentro de una misma transacción sin estados intermedios inválidos.

DROP TRIGGER IF EXISTS
  propiedad_operaciones_integridad_tg
ON public.propiedad_operaciones;

CREATE CONSTRAINT TRIGGER
  propiedad_operaciones_integridad_tg
AFTER INSERT OR UPDATE OR DELETE
ON public.propiedad_operaciones
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION
  public.propiedad_operaciones_validar_sincronizar();


COMMIT;
