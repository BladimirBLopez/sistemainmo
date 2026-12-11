-- Ambiente de cada fotografia (sala, cocina, dormitorio, etc.)

BEGIN;

ALTER TABLE public.propiedad_imagenes
  ADD COLUMN IF NOT EXISTS ambiente text NOT NULL DEFAULT 'otros';

DO $do$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'propiedad_imagenes_ambiente_check'
  ) THEN
    ALTER TABLE public.propiedad_imagenes
      ADD CONSTRAINT propiedad_imagenes_ambiente_check
      CHECK (ambiente IN (
        'fachada', 'sala', 'comedor', 'cocina', 'dormitorio',
        'bano', 'patio', 'garaje', 'vista', 'comunes',
        'plano', 'otros'
      ));
  END IF;
END $do$;

COMMIT;
