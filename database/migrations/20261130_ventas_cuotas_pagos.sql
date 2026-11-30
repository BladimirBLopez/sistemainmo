BEGIN;

ALTER TABLE public.reservas
  ALTER COLUMN fecha_reserva
  SET DEFAULT (NOW() AT TIME ZONE 'America/La_Paz')::date;

CREATE TABLE IF NOT EXISTS public.ventas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  propiedad_id bigint NOT NULL
    REFERENCES public.propiedades(id) ON DELETE RESTRICT,
  cliente_id bigint NOT NULL
    REFERENCES public.clientes(id) ON DELETE RESTRICT,
  agente_id bigint REFERENCES public.agentes(id) ON DELETE SET NULL,
  reserva_id bigint REFERENCES public.reservas(id) ON DELETE RESTRICT,
  modalidad text NOT NULL CHECK (modalidad IN
    ('contado','cuotas','reserva_anticipo','credito_bancario')),
  precio_total numeric NOT NULL CHECK (precio_total > 0),
  moneda text NOT NULL CHECK (moneda IN ('BOB','USD')),
  estado text NOT NULL DEFAULT 'activa'
    CHECK (estado IN ('activa','completada','anulada')),
  fecha_venta date NOT NULL
    DEFAULT (NOW() AT TIME ZONE 'America/La_Paz')::date,
  comision_porcentaje numeric
    CHECK (comision_porcentaje IS NULL
      OR (comision_porcentaje >= 0 AND comision_porcentaje <= 100)),
  notas text,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CHECK (modalidad <> 'reserva_anticipo' OR reserva_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ventas_una_vigente_idx
  ON public.ventas (propiedad_id) WHERE estado IN ('activa','completada');
CREATE UNIQUE INDEX IF NOT EXISTS ventas_una_por_reserva_idx
  ON public.ventas (reserva_id)
  WHERE reserva_id IS NOT NULL AND estado <> 'anulada';
CREATE INDEX IF NOT EXISTS ventas_cliente_idx ON public.ventas (cliente_id);
CREATE INDEX IF NOT EXISTS ventas_agente_idx
  ON public.ventas (agente_id) WHERE agente_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.cuotas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id bigint NOT NULL
    REFERENCES public.ventas(id) ON DELETE RESTRICT,
  numero integer NOT NULL CHECK (numero >= 1),
  concepto text NOT NULL DEFAULT 'cuota' CHECK (concepto IN
    ('anticipo','inicial','cuota','desembolso_banco','pago_unico')),
  monto numeric NOT NULL CHECK (monto > 0),
  vence_en date NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  UNIQUE (venta_id, numero)
);
CREATE INDEX IF NOT EXISTS cuotas_venta_idx
  ON public.cuotas (venta_id, vence_en);

CREATE TABLE IF NOT EXISTS public.pagos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id bigint NOT NULL
    REFERENCES public.ventas(id) ON DELETE RESTRICT,
  cuota_id bigint REFERENCES public.cuotas(id) ON DELETE RESTRICT,
  monto numeric NOT NULL CHECK (monto > 0),
  moneda text NOT NULL CHECK (moneda IN ('BOB','USD')),
  metodo text NOT NULL CHECK (metodo IN
    ('efectivo','qr','transferencia','deposito')),
  fecha_pago date NOT NULL
    DEFAULT (NOW() AT TIME ZONE 'America/La_Paz')::date,
  comprobante_url text,
  notas text,
  estado text NOT NULL DEFAULT 'registrado'
    CHECK (estado IN ('registrado','anulado')),
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pagos_venta_idx
  ON public.pagos (venta_id, fecha_pago DESC);
CREATE INDEX IF NOT EXISTS pagos_cuota_idx
  ON public.pagos (cuota_id) WHERE cuota_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.pagos_validar() RETURNS trigger AS $f$
DECLARE v record; pagado numeric;
BEGIN
  SELECT estado, moneda, precio_total INTO v
  FROM public.ventas WHERE id = NEW.venta_id FOR UPDATE;
  IF v.estado IS NULL OR v.estado = 'anulada' THEN
    RAISE EXCEPTION 'venta no disponible' USING ERRCODE = 'PG001';
  END IF;
  IF NEW.moneda <> v.moneda THEN
    RAISE EXCEPTION 'moneda distinta a la venta' USING ERRCODE = 'PG002';
  END IF;
  IF NEW.cuota_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.cuotas WHERE id = NEW.cuota_id AND venta_id = NEW.venta_id
  ) THEN
    RAISE EXCEPTION 'cuota de otra venta' USING ERRCODE = 'PG004';
  END IF;
  SELECT COALESCE(SUM(monto), 0) INTO pagado
  FROM public.pagos WHERE venta_id = NEW.venta_id AND estado = 'registrado';
  IF NEW.estado = 'registrado' AND pagado + NEW.monto > v.precio_total THEN
    RAISE EXCEPTION 'el pago supera el saldo' USING ERRCODE = 'PG003';
  END IF;
  RETURN NEW;
END $f$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.pagos_actualizar_venta() RETURNS trigger AS $f$
BEGIN
  UPDATE public.ventas v SET
    estado = CASE WHEN (
      SELECT COALESCE(SUM(p.monto), 0) FROM public.pagos p
      WHERE p.venta_id = v.id AND p.estado = 'registrado'
    ) >= v.precio_total THEN 'completada' ELSE 'activa' END,
    actualizado_en = NOW()
  WHERE v.id = NEW.venta_id AND v.estado IN ('activa','completada');
  RETURN NULL;
END $f$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.pagos_no_borrar() RETURNS trigger AS $f$
BEGIN
  RAISE EXCEPTION 'los pagos no se borran, se anulan' USING ERRCODE = 'PG005';
END $f$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS pagos_validar_tg ON public.pagos;
CREATE TRIGGER pagos_validar_tg BEFORE INSERT ON public.pagos
  FOR EACH ROW EXECUTE FUNCTION public.pagos_validar();
DROP TRIGGER IF EXISTS pagos_actualizar_venta_tg ON public.pagos;
CREATE TRIGGER pagos_actualizar_venta_tg AFTER INSERT OR UPDATE OF estado ON public.pagos
  FOR EACH ROW EXECUTE FUNCTION public.pagos_actualizar_venta();
DROP TRIGGER IF EXISTS pagos_no_borrar_tg ON public.pagos;
CREATE TRIGGER pagos_no_borrar_tg BEFORE DELETE ON public.pagos
  FOR EACH ROW EXECUTE FUNCTION public.pagos_no_borrar();

COMMIT;
