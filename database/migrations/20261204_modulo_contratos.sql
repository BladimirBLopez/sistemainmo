BEGIN;

-- =====================================================
-- 1. SECUENCIA PARA CÓDIGOS AUTOMÁTICOS
-- =====================================================

CREATE SEQUENCE IF NOT EXISTS public.contratos_codigo_seq;

-- =====================================================
-- 2. TABLA PRINCIPAL DE CONTRATOS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.contratos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  codigo text NOT NULL UNIQUE DEFAULT (
    'CTR-' ||
    to_char(
      (NOW() AT TIME ZONE 'America/La_Paz')::date,
      'YYYY'
    ) || '-' ||
    lpad(
      nextval('public.contratos_codigo_seq')::text,
      6,
      '0'
    )
  ),

  tipo text NOT NULL CHECK (
    tipo IN (
      'contrato_reserva',
      'promesa_compraventa',
      'compraventa',
      'adenda'
    )
  ),

  estado text NOT NULL DEFAULT 'borrador'
    CHECK (estado IN (
      'borrador',
      'pendiente_firma',
      'firmado',
      'anulado'
    )),

  -- Relaciones principales
  propiedad_id bigint NOT NULL
    REFERENCES public.propiedades(id) ON DELETE RESTRICT,

  comprador_id bigint NOT NULL
    REFERENCES public.clientes(id) ON DELETE RESTRICT,

  vendedor_id bigint
    REFERENCES public.clientes(id) ON DELETE RESTRICT,

  agente_id bigint
    REFERENCES public.agentes(id) ON DELETE SET NULL,

  venta_id bigint
    REFERENCES public.ventas(id) ON DELETE RESTRICT,

  reserva_id bigint
    REFERENCES public.reservas(id) ON DELETE RESTRICT,

  contrato_origen_id bigint
    REFERENCES public.contratos(id) ON DELETE RESTRICT,

  -- Información económica congelada
  moneda text NOT NULL
    CHECK (moneda IN ('BOB', 'USD')),

  precio_total numeric(18,2) NOT NULL
    CHECK (precio_total > 0),

  anticipo numeric(18,2) NOT NULL DEFAULT 0
    CHECK (anticipo >= 0),

  saldo numeric(18,2) NOT NULL DEFAULT 0
    CHECK (saldo >= 0),

  forma_pago_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(forma_pago_snapshot) = 'object'),

  -- Fotografía histórica de los datos contractuales
  datos_snapshot jsonb NOT NULL
    CHECK (jsonb_typeof(datos_snapshot) = 'object'),

  -- Texto definitivo utilizado para generar el PDF
  contenido_snapshot text NOT NULL
    CHECK (char_length(btrim(contenido_snapshot)) > 0),

  plantilla_version text NOT NULL DEFAULT 'v1',

  -- Fechas
  fecha_emision date NOT NULL DEFAULT
    (NOW() AT TIME ZONE 'America/La_Paz')::date,

  fecha_firma date,

  fecha_vigencia_inicio date,
  fecha_vigencia_fin date,

  lugar_firma text,

  -- Observaciones y anulaciones
  observaciones text,
  motivo_anulacion text,
  anulado_en timestamptz,

  creado_en timestamptz NOT NULL DEFAULT NOW(),
  actualizado_en timestamptz NOT NULL DEFAULT NOW(),

  -- Reglas de integridad
  CONSTRAINT contratos_importes_check
    CHECK (
      anticipo <= precio_total
      AND saldo <= precio_total
    ),

  CONSTRAINT contratos_vigencia_check
    CHECK (
      fecha_vigencia_fin IS NULL
      OR fecha_vigencia_inicio IS NULL
      OR fecha_vigencia_fin >= fecha_vigencia_inicio
    ),

  CONSTRAINT contratos_firma_check
    CHECK (
      estado <> 'firmado'
      OR fecha_firma IS NOT NULL
    ),

  CONSTRAINT contratos_anulacion_check
    CHECK (
      estado <> 'anulado'
      OR (
        NULLIF(btrim(motivo_anulacion), '') IS NOT NULL
        AND anulado_en IS NOT NULL
      )
    ),

  CONSTRAINT contratos_tipo_origen_check
    CHECK (
      (
        tipo = 'contrato_reserva'
        AND reserva_id IS NOT NULL
      )
      OR (
        tipo IN ('promesa_compraventa', 'compraventa')
        AND venta_id IS NOT NULL
      )
      OR (
        tipo = 'adenda'
        AND contrato_origen_id IS NOT NULL
      )
    ),

  CONSTRAINT contratos_adenda_check
    CHECK (
      tipo = 'adenda'
      OR contrato_origen_id IS NULL
    )
);

-- =====================================================
-- 3. ÍNDICES DE CONTRATOS
-- =====================================================

CREATE INDEX IF NOT EXISTS contratos_estado_idx
  ON public.contratos (estado);

CREATE INDEX IF NOT EXISTS contratos_propiedad_idx
  ON public.contratos (propiedad_id);

CREATE INDEX IF NOT EXISTS contratos_comprador_idx
  ON public.contratos (comprador_id);

CREATE INDEX IF NOT EXISTS contratos_venta_idx
  ON public.contratos (venta_id)
  WHERE venta_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS contratos_reserva_idx
  ON public.contratos (reserva_id)
  WHERE reserva_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS contratos_fecha_idx
  ON public.contratos (creado_en DESC);

-- Un contrato de reserva vigente por reserva
CREATE UNIQUE INDEX IF NOT EXISTS
  contratos_reserva_unico_idx
ON public.contratos (reserva_id)
WHERE tipo = 'contrato_reserva'
  AND estado <> 'anulado';

-- Una promesa y una compraventa vigentes por venta
CREATE UNIQUE INDEX IF NOT EXISTS
  contratos_venta_tipo_unico_idx
ON public.contratos (venta_id, tipo)
WHERE tipo IN ('promesa_compraventa', 'compraventa')
  AND estado <> 'anulado';

-- =====================================================
-- 4. DOCUMENTOS PDF
-- =====================================================

CREATE TABLE IF NOT EXISTS public.contrato_documentos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  contrato_id bigint NOT NULL
    REFERENCES public.contratos(id) ON DELETE RESTRICT,

  tipo text NOT NULL CHECK (
    tipo IN ('pdf_generado', 'pdf_firmado')
  ),

  version integer NOT NULL DEFAULT 1
    CHECK (version >= 1),

  nombre_archivo text NOT NULL
    CHECK (char_length(btrim(nombre_archivo)) > 0),

  mime_type text NOT NULL DEFAULT 'application/pdf'
    CHECK (mime_type = 'application/pdf'),

  url text NOT NULL
    CHECK (url LIKE 'https://%'),

  public_id text NOT NULL UNIQUE,

  tamano_bytes bigint NOT NULL
    CHECK (tamano_bytes BETWEEN 1 AND 26214400),

  sha256 text
    CHECK (
      sha256 IS NULL
      OR sha256 ~ '^[a-fA-F0-9]{64}$'
    ),

  es_actual boolean NOT NULL DEFAULT true,

  creado_en timestamptz NOT NULL DEFAULT NOW(),

  UNIQUE (contrato_id, tipo, version)
);

CREATE INDEX IF NOT EXISTS contrato_documentos_contrato_idx
  ON public.contrato_documentos (contrato_id, creado_en DESC);

-- Solo un PDF generado vigente por contrato
CREATE UNIQUE INDEX IF NOT EXISTS
  contrato_pdf_generado_actual_idx
ON public.contrato_documentos (contrato_id)
WHERE tipo = 'pdf_generado' AND es_actual = true;

-- Solo un PDF firmado vigente por contrato
CREATE UNIQUE INDEX IF NOT EXISTS
  contrato_pdf_firmado_actual_idx
ON public.contrato_documentos (contrato_id)
WHERE tipo = 'pdf_firmado' AND es_actual = true;

-- =====================================================
-- 5. HISTORIAL Y AUDITORÍA
-- =====================================================

CREATE TABLE IF NOT EXISTS public.contrato_eventos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  contrato_id bigint NOT NULL
    REFERENCES public.contratos(id) ON DELETE RESTRICT,

  evento text NOT NULL CHECK (
    evento IN (
      'creado',
      'pdf_generado',
      'pdf_firmado_subido',
      'firmado',
      'anulado',
      'documento_reemplazado',
      'reabierto',
      'observacion'
    )
  ),

  estado_anterior text,
  estado_nuevo text,

  actor_tipo text NOT NULL DEFAULT 'admin'
    CHECK (actor_tipo IN ('admin', 'sistema')),

  actor_referencia text,

  detalle jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(detalle) = 'object'),

  creado_en timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS contrato_eventos_historial_idx
  ON public.contrato_eventos (contrato_id, creado_en DESC);

-- =====================================================
-- 6. ACTUALIZACIÓN AUTOMÁTICA DE FECHAS
-- =====================================================

CREATE OR REPLACE FUNCTION public.contratos_actualizar_en()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contratos_actualizar_en_tg
ON public.contratos;

CREATE TRIGGER contratos_actualizar_en_tg
BEFORE UPDATE ON public.contratos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_actualizar_en();

-- =====================================================
-- 7. PROTEGER EL CONTENIDO CONTRACTUAL
-- =====================================================

CREATE OR REPLACE FUNCTION public.contratos_validar_cambios()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN

  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'borrador' THEN
      RAISE EXCEPTION
        'Los contratos deben crearse como borrador';
    END IF;

    RETURN NEW;
  END IF;

  -- Una vez emitido, el contenido queda congelado.
  IF OLD.estado <> 'borrador' AND (
    NEW.tipo IS DISTINCT FROM OLD.tipo
    OR NEW.propiedad_id IS DISTINCT FROM OLD.propiedad_id
    OR NEW.comprador_id IS DISTINCT FROM OLD.comprador_id
    OR NEW.vendedor_id IS DISTINCT FROM OLD.vendedor_id
    OR NEW.agente_id IS DISTINCT FROM OLD.agente_id
    OR NEW.venta_id IS DISTINCT FROM OLD.venta_id
    OR NEW.reserva_id IS DISTINCT FROM OLD.reserva_id
    OR NEW.contrato_origen_id IS DISTINCT FROM OLD.contrato_origen_id
    OR NEW.moneda IS DISTINCT FROM OLD.moneda
    OR NEW.precio_total IS DISTINCT FROM OLD.precio_total
    OR NEW.anticipo IS DISTINCT FROM OLD.anticipo
    OR NEW.saldo IS DISTINCT FROM OLD.saldo
    OR NEW.forma_pago_snapshot IS DISTINCT FROM OLD.forma_pago_snapshot
    OR NEW.datos_snapshot IS DISTINCT FROM OLD.datos_snapshot
    OR NEW.contenido_snapshot IS DISTINCT FROM OLD.contenido_snapshot
    OR NEW.plantilla_version IS DISTINCT FROM OLD.plantilla_version
    OR NEW.fecha_emision IS DISTINCT FROM OLD.fecha_emision
    OR NEW.fecha_vigencia_inicio IS DISTINCT FROM OLD.fecha_vigencia_inicio
    OR NEW.fecha_vigencia_fin IS DISTINCT FROM OLD.fecha_vigencia_fin
    OR NEW.lugar_firma IS DISTINCT FROM OLD.lugar_firma
    OR NEW.observaciones IS DISTINCT FROM OLD.observaciones
  ) THEN
    RAISE EXCEPTION
      'El contenido emitido no puede modificarse. Genere una adenda si corresponde';
  END IF;

  -- No permitir reactivar contratos anulados.
  IF OLD.estado = 'anulado'
     AND NEW.estado <> 'anulado' THEN
    RAISE EXCEPTION 'Un contrato anulado no puede reactivarse';
  END IF;

  -- Control de transiciones de estado.
  IF NEW.estado IS DISTINCT FROM OLD.estado THEN

    IF OLD.estado = 'borrador'
       AND NEW.estado IN ('pendiente_firma', 'anulado') THEN
      NULL;

    ELSIF OLD.estado = 'pendiente_firma'
       AND NEW.estado IN ('borrador', 'firmado', 'anulado') THEN
      NULL;

    ELSIF OLD.estado = 'firmado'
       AND NEW.estado = 'anulado' THEN
      NULL;

    ELSE
      RAISE EXCEPTION
        'Transición de estado contractual no permitida';
    END IF;

  END IF;

  -- Para emitir debe existir un PDF generado vigente.
  IF NEW.estado = 'pendiente_firma'
     AND NOT EXISTS (
       SELECT 1
       FROM public.contrato_documentos d
       WHERE d.contrato_id = NEW.id
         AND d.tipo = 'pdf_generado'
         AND d.es_actual = true
     ) THEN
    RAISE EXCEPTION
      'No se puede emitir un contrato sin PDF generado vigente';
  END IF;

  -- Para firmar debe existir el documento escaneado.
  IF NEW.estado = 'firmado' THEN

    IF NEW.fecha_firma IS NULL THEN
      RAISE EXCEPTION
        'Debe registrar la fecha de firma';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.contrato_documentos d
      WHERE d.contrato_id = NEW.id
        AND d.tipo = 'pdf_firmado'
        AND d.es_actual = true
    ) THEN
      RAISE EXCEPTION
        'Debe subir el PDF firmado antes de completar el contrato';
    END IF;

  END IF;

  -- Una anulación siempre requiere motivo y fecha.
  IF NEW.estado = 'anulado'
     AND (
       NULLIF(btrim(NEW.motivo_anulacion), '') IS NULL
       OR NEW.anulado_en IS NULL
     ) THEN
    RAISE EXCEPTION
      'Debe registrar el motivo y la fecha de anulación';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contratos_validar_cambios_tg
ON public.contratos;

CREATE TRIGGER contratos_validar_cambios_tg
BEFORE INSERT OR UPDATE ON public.contratos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_validar_cambios();

-- =====================================================
-- 8. PROHIBIR EL BORRADO DE DOCUMENTOS LEGALES
-- =====================================================

CREATE OR REPLACE FUNCTION public.contratos_no_borrar()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION
    'Los registros contractuales no se eliminan. Deben conservarse y, si corresponde, anularse';
END;
$$;

DROP TRIGGER IF EXISTS contratos_no_borrar_tg
ON public.contratos;

CREATE TRIGGER contratos_no_borrar_tg
BEFORE DELETE ON public.contratos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_no_borrar();

DROP TRIGGER IF EXISTS contrato_documentos_no_borrar_tg
ON public.contrato_documentos;

CREATE TRIGGER contrato_documentos_no_borrar_tg
BEFORE DELETE ON public.contrato_documentos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_no_borrar();

DROP TRIGGER IF EXISTS contrato_eventos_no_borrar_tg
ON public.contrato_eventos;

CREATE TRIGGER contrato_eventos_no_borrar_tg
BEFORE DELETE ON public.contrato_eventos
FOR EACH ROW
EXECUTE FUNCTION public.contratos_no_borrar();

-- =====================================================
-- 9. DESCRIPCIONES
-- =====================================================

COMMENT ON TABLE public.contratos IS
'Registro principal de contratos inmobiliarios de SILVERINMO';

COMMENT ON TABLE public.contrato_documentos IS
'Historial de PDF generados y documentos firmados escaneados';

COMMENT ON TABLE public.contrato_eventos IS
'Historial de acciones y cambios de los contratos';

COMMIT;
