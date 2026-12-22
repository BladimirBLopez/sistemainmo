-- Quita tablas que el sistema ya no usa:
--   cliente_intereses: sus datos pasaron a leads (fase de contactos).
--   propiedad_detalle: reemplazada por propiedades.detalle_dinamico.
--   usuario_codigos_recuperacion: nunca se uso (el respaldo es Google
--   y la llave de seguridad).
-- Por seguridad, cada tabla se borra solo si esta vacia; si tiene
-- filas, se deja intacta y se avisa en el registro.

BEGIN;

DO $$
DECLARE
  t text;
  filas bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cliente_intereses',
    'propiedad_detalle',
    'usuario_codigos_recuperacion'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      CONTINUE;
    END IF;

    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO filas;

    IF filas = 0 THEN
      EXECUTE format('DROP TABLE public.%I', t);
      RAISE NOTICE 'Tabla % quitada (estaba vacia)', t;
    ELSE
      RAISE NOTICE 'Tabla % conservada: tiene % filas', t, filas;
    END IF;
  END LOOP;
END
$$;

COMMIT;
