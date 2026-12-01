BEGIN;

-- 1. Validar documentos al momento de registrarlos
CREATE OR REPLACE FUNCTION public.contrato_documentos_validar_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_estado text;
BEGIN
  SELECT estado INTO v_estado
  FROM public.contratos
  WHERE id = NEW.contrato_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El contrato no existe';
  END IF;

  IF NEW.sha256 IS NULL THEN
    RAISE EXCEPTION 'El documento debe tener huella SHA-256';
  END IF;

  IF NEW.es_actual IS NOT TRUE THEN
    RAISE EXCEPTION 'Un documento nuevo debe ser la versión actual';
  END IF;

  IF NEW.tipo = 'pdf_generado' AND v_estado <> 'borrador' THEN
    RAISE EXCEPTION 'El PDF generado requiere un contrato en borrador';
  END IF;

  IF NEW.tipo = 'pdf_firmado'
     AND v_estado NOT IN ('pendiente_firma', 'firmado') THEN
    RAISE EXCEPTION 'El PDF firmado requiere un contrato pendiente de firma o firmado';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contrato_documentos_validar_insert_tg
ON public.contrato_documentos;

CREATE TRIGGER contrato_documentos_validar_insert_tg
BEFORE INSERT ON public.contrato_documentos
FOR EACH ROW
EXECUTE FUNCTION public.contrato_documentos_validar_insert();


-- 2. Proteger las versiones históricas de documentos
-- Solo se permite convertir la versión actual en histórica.
CREATE OR REPLACE FUNCTION public.contrato_documentos_proteger_cambios()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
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

DROP TRIGGER IF EXISTS contrato_documentos_proteger_cambios_tg
ON public.contrato_documentos;

CREATE TRIGGER contrato_documentos_proteger_cambios_tg
BEFORE UPDATE ON public.contrato_documentos
FOR EACH ROW
EXECUTE FUNCTION public.contrato_documentos_proteger_cambios();


-- 3. Proteger el historial de auditoría contra modificaciones
CREATE OR REPLACE FUNCTION public.contrato_eventos_no_modificar()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION
    'El historial contractual es inalterable';
END;
$$;

DROP TRIGGER IF EXISTS contrato_eventos_no_modificar_tg
ON public.contrato_eventos;

CREATE TRIGGER contrato_eventos_no_modificar_tg
BEFORE UPDATE ON public.contrato_eventos
FOR EACH ROW
EXECUTE FUNCTION public.contrato_eventos_no_modificar();


-- 4. Proteger la fecha de firma una vez firmado el contrato
CREATE OR REPLACE FUNCTION public.contratos_proteger_fecha_firma()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.estado = 'firmado'
     AND NEW.fecha_firma IS DISTINCT FROM OLD.fecha_firma THEN

    RAISE EXCEPTION
      'La fecha de firma de un contrato firmado no puede modificarse';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contratos_proteger_fecha_firma_tg
ON public.contratos;

CREATE TRIGGER contratos_proteger_fecha_firma_tg
BEFORE UPDATE ON public.contratos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_proteger_fecha_firma();

COMMIT;
