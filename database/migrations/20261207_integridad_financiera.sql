BEGIN;

-- Índice para consultar rápidamente los pagos vigentes por cuota.
CREATE INDEX IF NOT EXISTS pagos_cuota_registrado_idx
ON public.pagos (cuota_id)
WHERE estado = 'registrado' AND cuota_id IS NOT NULL;

-- Protección financiera centralizada en PostgreSQL.
CREATE OR REPLACE FUNCTION public.pagos_validar()
RETURNS trigger AS $f$
DECLARE
  v record;
  pagado_total numeric;
  monto_cuota numeric;
  pagado_cuota numeric;
BEGIN
  -- Bloqueo de la venta para evitar pagos concurrentes.
  SELECT estado, moneda, precio_total
  INTO v
  FROM public.ventas
  WHERE id = NEW.venta_id
  FOR UPDATE;

  IF v.estado IS NULL OR v.estado = 'anulada' THEN
    RAISE EXCEPTION 'venta no disponible'
      USING ERRCODE = 'PG001';
  END IF;

  IF NEW.moneda <> v.moneda THEN
    RAISE EXCEPTION 'moneda distinta a la venta'
      USING ERRCODE = 'PG002';
  END IF;

  -- Validar pertenencia y saldo de la cuota.
  IF NEW.cuota_id IS NOT NULL THEN

    SELECT c.monto
    INTO monto_cuota
    FROM public.cuotas c
    WHERE c.id = NEW.cuota_id
      AND c.venta_id = NEW.venta_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'cuota de otra venta'
        USING ERRCODE = 'PG004';
    END IF;

    SELECT COALESCE(SUM(p.monto), 0)
    INTO pagado_cuota
    FROM public.pagos p
    WHERE p.cuota_id = NEW.cuota_id
      AND p.estado = 'registrado';

    IF NEW.estado = 'registrado'
       AND pagado_cuota + NEW.monto > monto_cuota THEN
      RAISE EXCEPTION 'el pago supera el saldo de la cuota'
        USING ERRCODE = 'PG009';
    END IF;

  END IF;

  -- Validar también el saldo total de la venta.
  SELECT COALESCE(SUM(p.monto), 0)
  INTO pagado_total
  FROM public.pagos p
  WHERE p.venta_id = NEW.venta_id
    AND p.estado = 'registrado';

  IF NEW.estado = 'registrado'
     AND pagado_total + NEW.monto > v.precio_total THEN
    RAISE EXCEPTION 'el pago supera el saldo de la venta'
      USING ERRCODE = 'PG003';
  END IF;

  RETURN NEW;
END;
$f$ LANGUAGE plpgsql;

COMMIT;
