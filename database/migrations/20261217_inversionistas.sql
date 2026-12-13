BEGIN;
CREATE TABLE IF NOT EXISTS public.inversionistas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 3 AND 160),
  documento text, telefono text, email text, notas text,
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.inversiones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inversionista_id bigint NOT NULL REFERENCES public.inversionistas(id) ON DELETE RESTRICT,
  proyecto_id bigint NOT NULL REFERENCES public.proyectos(id) ON DELETE RESTRICT,
  tipo text NOT NULL CHECK (tipo IN ('participacion','prestamo','terreno')),
  monto numeric NOT NULL CHECK (monto > 0),
  moneda text NOT NULL CHECK (moneda IN ('BOB','USD')),
  porcentaje numeric CHECK (porcentaje > 0 AND porcentaje <= 100),
  fecha_contrato date, contrato_url text, notas text,
  estado text NOT NULL DEFAULT 'vigente'
    CHECK (estado IN ('vigente','liquidada','anulada')),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inversiones_inversionista_idx ON public.inversiones (inversionista_id);
CREATE INDEX IF NOT EXISTS inversiones_proyecto_idx ON public.inversiones (proyecto_id);
CREATE TABLE IF NOT EXISTS public.inversion_movimientos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inversion_id bigint NOT NULL REFERENCES public.inversiones(id) ON DELETE RESTRICT,
  tipo text NOT NULL CHECK (tipo IN ('aporte','devolucion','ganancia')),
  monto numeric NOT NULL CHECK (monto > 0),
  fecha date NOT NULL DEFAULT (NOW() AT TIME ZONE 'America/La_Paz')::date,
  metodo text NOT NULL CHECK (metodo IN ('efectivo','qr','transferencia','deposito')),
  comprobante_url text, notas text,
  estado text NOT NULL DEFAULT 'registrado' CHECK (estado IN ('registrado','anulado')),
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inversion_mov_idx ON public.inversion_movimientos (inversion_id, fecha);
COMMIT;
