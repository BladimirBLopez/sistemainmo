BEGIN;

ALTER TABLE public.reservas
  ADD COLUMN IF NOT EXISTS metodo_anticipo text NOT NULL DEFAULT 'efectivo'
    CHECK (metodo_anticipo IN ('efectivo','qr','transferencia','deposito')),
  ADD COLUMN IF NOT EXISTS estado_anticipo text NOT NULL DEFAULT 'retenido'
    CHECK (estado_anticipo IN ('retenido','aplicado','devuelto','perdido')),
  ADD COLUMN IF NOT EXISTS motivo_cancelacion text;

ALTER TABLE public.ventas
  ADD COLUMN IF NOT EXISTS motivo_anulacion text,
  ADD COLUMN IF NOT EXISTS anulada_en timestamptz;
ALTER TABLE public.ventas DROP CONSTRAINT IF EXISTS ventas_anulada_motivo_check;
ALTER TABLE public.ventas ADD CONSTRAINT ventas_anulada_motivo_check
  CHECK (estado <> 'anulada' OR BTRIM(COALESCE(motivo_anulacion, '')) <> '');

ALTER TABLE public.pagos
  ADD COLUMN IF NOT EXISTS motivo_anulacion text,
  ADD COLUMN IF NOT EXISTS anulado_en timestamptz;

CREATE OR REPLACE FUNCTION public.pagos_validar_update() RETURNS trigger AS $f$
BEGIN
  IF NEW.venta_id <> OLD.venta_id OR NEW.monto <> OLD.monto
     OR NEW.moneda <> OLD.moneda
     OR NEW.cuota_id IS DISTINCT FROM OLD.cuota_id THEN
    RAISE EXCEPTION 'un pago solo se puede anular' USING ERRCODE = 'PG006';
  END IF;
  IF OLD.estado = 'anulado' AND NEW.estado = 'registrado' THEN
    RAISE EXCEPTION 'un pago anulado no se reactiva' USING ERRCODE = 'PG007';
  END IF;
  IF OLD.estado = 'registrado' AND NEW.estado = 'anulado' THEN
    IF BTRIM(COALESCE(NEW.motivo_anulacion, '')) = '' THEN
      RAISE EXCEPTION 'anular exige un motivo' USING ERRCODE = 'PG008';
    END IF;
    NEW.anulado_en := NOW();
  END IF;
  RETURN NEW;
END $f$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS pagos_validar_update_tg ON public.pagos;
CREATE TRIGGER pagos_validar_update_tg BEFORE UPDATE ON public.pagos
  FOR EACH ROW EXECUTE FUNCTION public.pagos_validar_update();

COMMIT;
