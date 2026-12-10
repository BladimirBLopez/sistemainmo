BEGIN;

CREATE TABLE IF NOT EXISTS public.propiedad_vistas_limites (
  ip_hash text PRIMARY KEY,
  vistas integer NOT NULL DEFAULT 1,
  ventana_inicio timestamptz NOT NULL DEFAULT NOW(),
  actualizado_en timestamptz NOT NULL DEFAULT NOW()
);

COMMIT;
