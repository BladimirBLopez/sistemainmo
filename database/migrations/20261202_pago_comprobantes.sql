BEGIN;

CREATE TABLE IF NOT EXISTS public.pago_comprobantes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pago_id bigint NOT NULL
    REFERENCES public.pagos(id) ON DELETE RESTRICT,
  url text NOT NULL,
  public_id text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pago_comprobantes_pago_idx
  ON public.pago_comprobantes (pago_id);

COMMIT;
