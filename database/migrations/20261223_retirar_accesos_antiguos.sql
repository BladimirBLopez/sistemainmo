-- Fase 2a: se retiran los accesos antiguos.
-- Desde aqui solo existe el acceso central (/acceso):
-- una cuenta por persona, una tabla de sesiones.
--
-- Se eliminan:
--   * sesiones antiguas: admin_sesiones, agente_sesiones,
--     portal_sesiones
--   * intentos de login antiguos: admin_login_intentos,
--     agente_login_intentos, portal_login_intentos
--   * credenciales antiguas de agentes: password_hash,
--     google_sub, session_version
--   * columnas de transicion acceso_central_desde
--     (el vinculo es usuario_id)
--   * funciones y triggers que solo servian a lo anterior

BEGIN;

-- 1. Aceptar invitacion sin los pasos de transicion.
CREATE OR REPLACE FUNCTION public.aceptar_invitacion(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_hash text
)
RETURNS bigint
LANGUAGE plpgsql
-- Igual que en la fase 1: valida por dentro la sesion,
-- el correo y el destino.
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inv public.invitaciones%ROWTYPE;
    v_email text;
    v_destino bigint;
    v_rol bigint;
    v_estado text;
    v_filas integer;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,p_version,p_sesion,false
    ) THEN
        RETURN NULL;
    END IF;

    SELECT email INTO v_email
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    SELECT * INTO v_inv
    FROM public.invitaciones
    WHERE token_hash = p_hash
      AND email_destino = v_email
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
      AND expira_en > clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF NOT public.usuario_permiso_vigente(
        v_inv.emitida_por,
        public.invitacion_permiso(v_inv.tipo),
        v_inv.empresa_id
    ) THEN
        RETURN NULL;
    END IF;

    v_destino := COALESCE(
        v_inv.empresa_id,
        v_inv.cliente_id,
        v_inv.agente_id,
        v_inv.inversionista_id
    );

    IF NOT public.invitacion_destino_disponible(
        v_inv.tipo,v_destino
    ) OR NOT public.invitacion_correo_coincide(
        v_inv.tipo,v_destino,v_email
    ) THEN
        RETURN NULL;
    END IF;

    IF v_inv.tipo = 'empresa' THEN

        SELECT id INTO v_rol
        FROM public.roles
        WHERE id = v_inv.rol_id
          AND activo
          AND alcance = 'empresa'
          AND codigo IN (
              'empresa_operador','empresa_lector'
          );

        IF v_rol IS NULL THEN
            RETURN NULL;
        END IF;

        SELECT estado INTO v_estado
        FROM public.empresa_miembros
        WHERE empresa_id = v_inv.empresa_id
          AND usuario_id = p_usuario
        FOR UPDATE;

        IF FOUND AND v_estado <> 'activo' THEN
            RETURN NULL;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.empresa_miembro_roles
            WHERE empresa_id = v_inv.empresa_id
              AND usuario_id = p_usuario
              AND rol_id = v_rol
        ) THEN
            RETURN NULL;
        END IF;

        INSERT INTO public.empresa_miembros (
            empresa_id,usuario_id,estado
        )
        VALUES (
            v_inv.empresa_id,p_usuario,'activo'
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.empresa_miembro_roles (
            empresa_id,usuario_id,rol_id,asignado_por
        )
        VALUES (
            v_inv.empresa_id,p_usuario,
            v_rol,v_inv.emitida_por
        );

    ELSE

        SELECT id INTO v_rol
        FROM public.roles
        WHERE codigo = v_inv.tipo
          AND alcance = 'global'
          AND activo;

        IF v_rol IS NULL THEN
            RETURN NULL;
        END IF;

        IF v_inv.tipo = 'cliente' THEN
            UPDATE public.clientes
            SET usuario_id = p_usuario
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSIF v_inv.tipo = 'agente' THEN
            UPDATE public.agentes
            SET usuario_id = p_usuario
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSIF v_inv.tipo = 'inversionista' THEN
            UPDATE public.inversionistas
            SET usuario_id = p_usuario
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSE
            RETURN NULL;
        END IF;

        GET DIAGNOSTICS v_filas = ROW_COUNT;

        IF v_filas <> 1 THEN
            RAISE EXCEPTION 'Vinculacion incompatible';
        END IF;

        INSERT INTO public.usuario_roles (
            usuario_id,rol_id,asignado_por
        )
        VALUES (
            p_usuario,v_rol,v_inv.emitida_por
        )
        ON CONFLICT DO NOTHING;

    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.invitaciones
    SET utilizada_en = v_ahora,
        aceptada_por = p_usuario
    WHERE id = v_inv.id
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
      AND expira_en > v_ahora;

    GET DIAGNOSTICS v_filas = ROW_COUNT;

    IF v_filas <> 1 THEN
        RAISE EXCEPTION 'Invitacion incompatible';
    END IF;

    -- Invalidar sesiones centrales anteriores.
    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        empresa_id,recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_usuario,p_usuario,v_inv.empresa_id,
        'invitacion',v_inv.id::text,
        'invitacion.aceptada','exitoso'
    );

    RETURN v_inv.id;
END;
$func$;


-- 2. Triggers y funciones del acceso antiguo.
DROP TRIGGER clientes_revocar_portal ON public.clientes;
DROP TRIGGER inversionistas_revocar_portal ON public.inversionistas;
DROP FUNCTION public.revocar_portal_por_cambio_perfil();
DROP FUNCTION public.revocar_sesiones_comerciales_anteriores(
    text, text, text, text
);

-- El primer administrador ya fue asignado.
DROP FUNCTION public.asignar_primer_administrador(
    bigint, bigint, text
);

-- 3. Columnas de transicion.
ALTER TABLE public.clientes
    DROP CONSTRAINT clientes_acceso_central_check,
    DROP COLUMN acceso_central_desde;

ALTER TABLE public.agentes
    DROP CONSTRAINT agentes_acceso_central_check,
    DROP COLUMN acceso_central_desde;

ALTER TABLE public.inversionistas
    DROP CONSTRAINT inversionistas_acceso_central_check,
    DROP COLUMN acceso_central_desde;

-- 4. Sesiones e intentos antiguos.
DROP TABLE
    public.admin_sesiones,
    public.agente_sesiones,
    public.portal_sesiones,
    public.admin_login_intentos,
    public.agente_login_intentos,
    public.portal_login_intentos;

-- 5. Credenciales antiguas de agentes.
ALTER TABLE public.agentes
    DROP COLUMN password_hash,
    DROP COLUMN google_sub,
    DROP COLUMN session_version;

COMMIT;
