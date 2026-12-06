BEGIN;

DO $do$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'propiedades_proyecto_id_fkey' AND conrelid = 'public.propiedades'::regclass) THEN
    ALTER TABLE public.propiedades ADD CONSTRAINT propiedades_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE SET NULL;
  END IF;
END $do$;

COMMIT;
