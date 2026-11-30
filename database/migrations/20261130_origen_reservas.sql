BEGIN;

ALTER TABLE public.propiedades
  ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'propia',
  ADD COLUMN IF NOT EXISTS propietario_id bigint
    REFERENCES public.clientes(id) ON DELETE RESTRICT;

ALTER TABLE public.propiedades
  DROP CONSTRAINT IF EXISTS propiedades_origen_check;
ALTER TABLE public.propiedades
  ADD CONSTRAINT propiedades_origen_check
  CHECK (origen IN ('propia','tercero')
    AND (origen = 'propia' OR propietario_id IS NOT NULL));

CREATE TABLE IF NOT EXISTS public.reservas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  propiedad_id bigint NOT NULL
    REFERENCES public.propiedades(id) ON DELETE RESTRICT,
  cliente_id bigint NOT NULL
    REFERENCES public.clientes(id) ON DELETE RESTRICT,
  agente_id bigint REFERENCES public.agentes(id) ON DELETE SET NULL,
  anticipo numeric NOT NULL DEFAULT 0 CHECK (anticipo >= 0),
  moneda text NOT NULL CHECK (moneda IN ('BOB','USD')),
  estado text NOT NULL DEFAULT 'activa'
    CHECK (estado IN ('activa','convertida','cancelada','vencida')),
  fecha_reserva date NOT NULL DEFAULT CURRENT_DATE,
  vence_en date NOT NULL,
  notas text,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CHECK (vence_en >= fecha_reserva)
);
CREATE UNIQUE INDEX IF NOT EXISTS reservas_una_activa_idx
  ON public.reservas (propiedad_id) WHERE estado = 'activa';
CREATE INDEX IF NOT EXISTS reservas_cliente_idx
  ON public.reservas (cliente_id);
CREATE INDEX IF NOT EXISTS reservas_agente_idx
  ON public.reservas (agente_id) WHERE agente_id IS NOT NULL;

COMMIT;
