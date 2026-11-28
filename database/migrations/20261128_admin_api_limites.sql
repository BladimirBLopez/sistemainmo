BEGIN;
CREATE TABLE IF NOT EXISTS public.admin_api_limites (
  clave text PRIMARY KEY,
  solicitudes integer NOT NULL DEFAULT 0,
  ventana_inicio timestamptz NOT NULL DEFAULT NOW(),
  actualizado_en timestamptz NOT NULL DEFAULT NOW()
);
COMMIT;
