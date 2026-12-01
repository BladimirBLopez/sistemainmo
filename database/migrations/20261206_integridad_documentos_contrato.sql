BEGIN;

-- Serializar las operaciones de archivo de documentos
CREATE OR REPLACE FUNCTION public.contrato_documentos_proteger_cambios()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM 1
  FROM public.contratos
  WHERE id = OLD.contrato_id
  FOR UPDATE;

  IF OLD.es_actual IS DISTINCT FROM TRUE
     OR NEW.es_actual IS DISTINCT FROM FALSE
     OR (to_jsonb(NEW) - 'es_actual')
        IS DISTINCT FROM
        (to_jsonb(OLD) - 'es_actual') THEN

    RAISE EXCEPTION
      'Los documentos son inmutables. Solo se permite archivar una versión actual';
  END IF;

  RETURN NEW;
END;
$$;

-- Verificar que siempre exista el documento vigente obligatorio
CREATE OR REPLACE FUNCTION public.contrato_documentos_verificar_actuales()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_estado text;
BEGIN
  SELECT estado INTO v_estado
  FROM public.contratos
  WHERE id = NEW.contrato_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El contrato no existe';
  END IF;

  IF v_estado = 'pendiente_firma'
     AND NOT EXISTS (
       SELECT 1
       FROM public.contrato_documentos
       WHERE contrato_id = NEW.contrato_id
         AND tipo = 'pdf_generado'
         AND es_actual = TRUE
     ) THEN
    RAISE EXCEPTION
      'El contrato pendiente de firma debe conservar un PDF generado vigente';
  END IF;

  IF v_estado = 'firmado'
     AND NOT EXISTS (
       SELECT 1
       FROM public.contrato_documentos
       WHERE contrato_id = NEW.contrato_id
         AND tipo = 'pdf_firmado'
         AND es_actual = TRUE
     ) THEN
    RAISE EXCEPTION
      'El contrato firmado debe conservar un PDF firmado vigente';
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS contrato_documentos_integridad_diferida_tg
ON public.contrato_documentos;

CREATE CONSTRAINT TRIGGER contrato_documentos_integridad_diferida_tg
AFTER INSERT OR UPDATE ON public.contrato_documentos
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.contrato_documentos_verificar_actuales();

COMMIT;
