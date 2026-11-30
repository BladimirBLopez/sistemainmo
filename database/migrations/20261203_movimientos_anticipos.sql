BEGIN;

-- Identificar los pagos aplicados desde una reserva
ALTER TABLE public.pagos
ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'cobro_venta';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pagos_origen_check'
      AND conrelid = 'public.pagos'::regclass
  ) THEN
    ALTER TABLE public.pagos
    ADD CONSTRAINT pagos_origen_check
    CHECK (origen IN ('cobro_venta', 'anticipo_reserva'));
  END IF;
END $$;

-- Libro de movimientos de anticipos
CREATE TABLE IF NOT EXISTS public.movimientos_reserva (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reserva_id bigint NOT NULL
    REFERENCES public.reservas(id) ON DELETE RESTRICT,

  tipo text NOT NULL
    CHECK (tipo IN (
      'ingreso_anticipo',
      'devolucion_anticipo'
    )),

  monto numeric NOT NULL CHECK (monto > 0),

  moneda text NOT NULL
    CHECK (moneda IN ('BOB', 'USD')),

  metodo text NOT NULL
    CHECK (metodo IN (
      'efectivo', 'qr', 'transferencia', 'deposito'
    )),

  fecha_movimiento date NOT NULL
    DEFAULT (NOW() AT TIME ZONE 'America/La_Paz')::date,

  notas text,
  creado_en timestamptz NOT NULL DEFAULT NOW()
);

-- Un ingreso inicial por reserva
CREATE UNIQUE INDEX IF NOT EXISTS
movimientos_reserva_ingreso_unico_idx
ON public.movimientos_reserva (reserva_id)
WHERE tipo = 'ingreso_anticipo';

-- Una devolución íntegra por reserva
CREATE UNIQUE INDEX IF NOT EXISTS
movimientos_reserva_devolucion_unica_idx
ON public.movimientos_reserva (reserva_id)
WHERE tipo = 'devolucion_anticipo';

CREATE INDEX IF NOT EXISTS movimientos_reserva_fecha_idx
ON public.movimientos_reserva (fecha_movimiento DESC);

-- Recuperar los anticipos históricos recibidos
INSERT INTO public.movimientos_reserva (
  reserva_id, tipo, monto, moneda, metodo,
  fecha_movimiento, notas
)
SELECT
  r.id,
  'ingreso_anticipo',
  r.anticipo,
  r.moneda,
  r.metodo_anticipo,
  r.fecha_reserva,
  'Anticipo recibido al registrar la reserva'
FROM public.reservas r
WHERE r.anticipo > 0
ON CONFLICT (reserva_id)
WHERE tipo = 'ingreso_anticipo'
DO NOTHING;

COMMIT;
