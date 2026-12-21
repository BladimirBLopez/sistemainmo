-- Fase 2b: el sistema es de una sola constructora.
-- Se retira el modulo de empresas (multiempresa) que
-- nunca se uso, y el "alcance" de los roles.
--
-- Se eliminan: empresas, empresa_miembros,
-- empresa_miembro_roles, roles y permisos empresariales,
-- columnas alcance / empresa_id / rol_id, y las
-- funciones suspender_membresia, retirar_rol_empresarial
-- y desvincular_perfil_usuario (sin uso).
--
-- Las invitaciones, el administrador y la seguridad del
-- dispositivo siguen funcionando igual.

BEGIN;

-- 1. Permisos: solo roles globales.
DROP FUNCTION public.suspender_membresia(bigint,bigint,text,bigint,bigint);
DROP FUNCTION public.retirar_rol_empresarial(bigint,bigint,text,bigint,bigint,text);
DROP FUNCTION public.desvincular_perfil_usuario(bigint,bigint,text,text,bigint,bigint);
DROP FUNCTION public.emitir_invitacion(bigint,bigint,text,text,bigint,text,text,text);
DROP FUNCTION public.usuario_autorizacion_vigente(bigint,bigint,text,text,bigint);
DROP FUNCTION public.usuario_permiso_vigente(bigint,text,bigint);

CREATE FUNCTION public.usuario_permiso_vigente(
    p_usuario_id bigint,
    p_permiso text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
    SELECT EXISTS (
        SELECT 1
        FROM public.usuarios u
        JOIN public.usuario_roles ur ON ur.usuario_id = u.id
        JOIN public.roles r ON r.id = ur.rol_id
        JOIN public.rol_permisos rp ON rp.rol_id = r.id
        JOIN public.permisos p ON p.id = rp.permiso_id
        WHERE u.id = p_usuario_id
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND r.activo
          AND p.codigo = p_permiso
    );
$func$;

-- Sesion vigente con verificacion reciente del
-- dispositivo + permiso.
CREATE FUNCTION public.usuario_autorizacion_vigente(
    p_usuario_id bigint,
    p_version bigint,
    p_sesion_hash text,
    p_permiso text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
    SELECT
        public.usuario_sesion_vigente(
            p_usuario_id, p_version, p_sesion_hash, true
        )
        AND public.usuario_permiso_vigente(
            p_usuario_id, p_permiso
        );
$func$;

REVOKE ALL ON FUNCTION
    public.usuario_permiso_vigente(bigint,text),
    public.usuario_autorizacion_vigente(bigint,bigint,text,text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
    public.usuario_permiso_vigente(bigint,text),
    public.usuario_autorizacion_vigente(bigint,bigint,text,text)
TO inmo_autenticacion;

-- 2. Ayudantes de invitacion sin el caso "empresa".
CREATE OR REPLACE FUNCTION public.invitacion_permiso(
    p_tipo text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
AS $func$
    SELECT CASE
        WHEN p_tipo IN ('cliente','agente','inversionista')
        THEN 'plataforma.perfiles.vincular'
    END;
$func$;

CREATE OR REPLACE FUNCTION public.invitacion_destino_disponible(
    p_tipo text,
    p_destino bigint
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
    SELECT CASE p_tipo
        WHEN 'cliente' THEN EXISTS (
            SELECT 1 FROM public.clientes
            WHERE id = p_destino AND estado = 'activo'
              AND usuario_id IS NULL
        )
        WHEN 'agente' THEN EXISTS (
            SELECT 1 FROM public.agentes
            WHERE id = p_destino AND estado = 'activo'
              AND usuario_id IS NULL
        )
        WHEN 'inversionista' THEN EXISTS (
            SELECT 1 FROM public.inversionistas
            WHERE id = p_destino AND estado = 'activo'
              AND usuario_id IS NULL
        )
        ELSE false
    END;
$func$;

CREATE OR REPLACE FUNCTION public.invitacion_correo_coincide(
    p_tipo text,
    p_destino bigint,
    p_email text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
    SELECT CASE p_tipo
        WHEN 'cliente' THEN EXISTS (
            SELECT 1 FROM public.clientes
            WHERE id = p_destino
              AND lower(btrim(email)) = p_email
        )
        WHEN 'agente' THEN EXISTS (
            SELECT 1 FROM public.agentes
            WHERE id = p_destino
              AND lower(btrim(email)) = p_email
        )
        WHEN 'inversionista' THEN EXISTS (
            SELECT 1 FROM public.inversionistas
            WHERE id = p_destino
              AND lower(btrim(email)) = p_email
        )
        ELSE false
    END;
$func$;

-- 3. Tabla de invitaciones sin empresa ni rol.
DROP INDEX public.invitaciones_empresa_pendiente_uq;

ALTER TABLE public.invitaciones
    DROP COLUMN empresa_id,
    DROP COLUMN rol_id,
    DROP COLUMN alcance;

-- Al quitar empresa_id, PostgreSQL borra el CHECK de
-- "un solo destino"; se rehace con los tres perfiles.
ALTER TABLE public.invitaciones
    DROP CONSTRAINT IF EXISTS invitaciones_tipo_check,
    ADD CONSTRAINT invitaciones_tipo_check
        CHECK (tipo IN ('cliente','agente','inversionista')),
    ADD CONSTRAINT invitaciones_un_destino_check
        CHECK (num_nonnulls(cliente_id, agente_id, inversionista_id) = 1);

-- 4. Emitir, aceptar y anular (mismas reglas, sin empresa).
CREATE FUNCTION public.emitir_invitacion(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_tipo text,
    p_destino bigint,
    p_email text,
    p_hash text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_id bigint;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_tipo IS NULL OR p_tipo NOT IN (
        'cliente','agente','inversionista'
    ) THEN
        RETURN NULL;
    END IF;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor, p_version, p_sesion,
        public.invitacion_permiso(p_tipo)
    ) THEN
        RETURN NULL;
    END IF;

    IF NOT public.invitacion_destino_disponible(p_tipo, p_destino)
       OR NOT public.invitacion_correo_coincide(p_tipo, p_destino, p_email)
    THEN
        RETURN NULL;
    END IF;

    v_ahora := clock_timestamp();

    -- Las vencidas de ese destino se cierran y se auditan.
    WITH vencidas AS (
        UPDATE public.invitaciones i
        SET revocada_en = v_ahora
        WHERE i.tipo = p_tipo
          AND i.utilizada_en IS NULL
          AND i.revocada_en IS NULL
          AND i.expira_en <= v_ahora
          AND (
            (p_tipo = 'cliente' AND i.cliente_id = p_destino)
            OR (p_tipo = 'agente' AND i.agente_id = p_destino)
            OR (p_tipo = 'inversionista' AND i.inversionista_id = p_destino)
          )
        RETURNING i.id
    )
    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, recurso_tipo, recurso_id, evento, resultado
    )
    SELECT p_actor, 'invitacion', id::text,
           'invitacion.expirada', 'exitoso'
    FROM vencidas;

    INSERT INTO public.invitaciones (
        tipo, cliente_id, agente_id, inversionista_id,
        email_destino, token_hash, emitida_por,
        creado_en, expira_en
    )
    VALUES (
        p_tipo,
        CASE WHEN p_tipo = 'cliente' THEN p_destino END,
        CASE WHEN p_tipo = 'agente' THEN p_destino END,
        CASE WHEN p_tipo = 'inversionista' THEN p_destino END,
        p_email, p_hash, p_actor,
        v_ahora, v_ahora + interval '24 hours'
    )
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, recurso_tipo, recurso_id, evento, resultado
    )
    VALUES (
        p_actor, 'invitacion', v_id::text,
        'invitacion.emitida', 'exitoso'
    );

    RETURN v_id;
END;
$func$;

CREATE OR REPLACE FUNCTION public.aceptar_invitacion(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_hash text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inv public.invitaciones%ROWTYPE;
    v_email text;
    v_destino bigint;
    v_rol bigint;
    v_filas integer;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF NOT public.usuario_sesion_vigente(
        p_usuario, p_version, p_sesion, false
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

    -- Quien invito debe seguir teniendo el permiso.
    IF NOT public.usuario_permiso_vigente(
        v_inv.emitida_por,
        public.invitacion_permiso(v_inv.tipo)
    ) THEN
        RETURN NULL;
    END IF;

    v_destino := COALESCE(
        v_inv.cliente_id, v_inv.agente_id, v_inv.inversionista_id
    );

    IF NOT public.invitacion_destino_disponible(v_inv.tipo, v_destino)
       OR NOT public.invitacion_correo_coincide(v_inv.tipo, v_destino, v_email)
    THEN
        RETURN NULL;
    END IF;

    SELECT id INTO v_rol
    FROM public.roles
    WHERE codigo = v_inv.tipo AND activo;

    IF v_rol IS NULL THEN
        RETURN NULL;
    END IF;

    IF v_inv.tipo = 'cliente' THEN
        UPDATE public.clientes SET usuario_id = p_usuario
        WHERE id = v_destino AND estado = 'activo'
          AND usuario_id IS NULL AND lower(btrim(email)) = v_email;
    ELSIF v_inv.tipo = 'agente' THEN
        UPDATE public.agentes SET usuario_id = p_usuario
        WHERE id = v_destino AND estado = 'activo'
          AND usuario_id IS NULL AND lower(btrim(email)) = v_email;
    ELSE
        UPDATE public.inversionistas SET usuario_id = p_usuario
        WHERE id = v_destino AND estado = 'activo'
          AND usuario_id IS NULL AND lower(btrim(email)) = v_email;
    END IF;

    GET DIAGNOSTICS v_filas = ROW_COUNT;

    IF v_filas <> 1 THEN
        RAISE EXCEPTION 'Vinculacion incompatible';
    END IF;

    INSERT INTO public.usuario_roles (usuario_id, rol_id, asignado_por)
    VALUES (p_usuario, v_rol, v_inv.emitida_por)
    ON CONFLICT DO NOTHING;

    v_ahora := clock_timestamp();

    UPDATE public.invitaciones
    SET utilizada_en = v_ahora, aceptada_por = p_usuario
    WHERE id = v_inv.id
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
      AND expira_en > v_ahora;

    GET DIAGNOSTICS v_filas = ROW_COUNT;

    IF v_filas <> 1 THEN
        RAISE EXCEPTION 'Invitacion incompatible';
    END IF;

    -- Invalidar sesiones centrales anteriores.
    PERFORM public.invalidar_acceso_usuario(p_usuario, v_ahora);

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id,
        recurso_tipo, recurso_id, evento, resultado
    )
    VALUES (
        p_usuario, p_usuario,
        'invitacion', v_inv.id::text,
        'invitacion.aceptada', 'exitoso'
    );

    RETURN v_inv.id;
END;
$func$;

CREATE OR REPLACE FUNCTION public.revocar_invitacion(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_invitacion bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inv public.invitaciones%ROWTYPE;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    SELECT * INTO v_inv
    FROM public.invitaciones
    WHERE id = p_invitacion
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor, p_version, p_sesion,
        public.invitacion_permiso(v_inv.tipo)
    ) THEN
        RETURN false;
    END IF;

    UPDATE public.invitaciones
    SET revocada_en = clock_timestamp()
    WHERE id = v_inv.id;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, recurso_tipo, recurso_id, evento, resultado
    )
    VALUES (
        p_actor, 'invitacion', v_inv.id::text,
        'invitacion.revocada', 'exitoso'
    );

    RETURN true;
END;
$func$;

REVOKE ALL ON FUNCTION
    public.emitir_invitacion(bigint,bigint,text,text,bigint,text,text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
    public.emitir_invitacion(bigint,bigint,text,text,bigint,text,text)
TO inmo_autenticacion;

-- 5. Seguridad del dispositivo: misma logica, nueva firma
--    de usuario_permiso_vigente (sin empresa).
CREATE OR REPLACE FUNCTION public.emitir_desafio_mfa(p_usuario bigint, p_version bigint, p_sesion text, p_operacion text, p_desafio text, p_password_verificado text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_ahora timestamptz;
    v_inicial boolean := false;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_operacion IS NULL
        OR p_operacion NOT IN (
            'registrar_factor',
            'verificar_factor'
        )
        OR p_desafio IS NULL
        OR p_desafio !~ '^[0-9a-f]{64}$'
    THEN
        RETURN false;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,p_version,p_sesion,false
    ) THEN
        RETURN false;
    END IF;

    IF p_operacion = 'registrar_factor' THEN
        v_inicial := NOT EXISTS (
            SELECT 1
            FROM public.usuario_factores_mfa
            WHERE usuario_id = p_usuario
        );

        IF v_inicial THEN
            IF NOT (
                    -- Cuenta con contrasena: confirmarla.
                    (
                        p_password_verificado IS NOT NULL
                        AND EXISTS (
                            SELECT 1
                            FROM public.usuarios
                            WHERE id = p_usuario
                              AND password_hash =
                                  p_password_verificado
                        )
                    )
                    OR
                    -- Cuenta solo Google: inicio de sesion
                    -- reciente (ultimos 10 minutos).
                    (
                        p_password_verificado IS NULL
                        AND EXISTS (
                            SELECT 1
                            FROM public.usuarios
                            WHERE id = p_usuario
                              AND password_hash IS NULL
                        )
                        AND EXISTS (
                            SELECT 1
                            FROM public.usuario_identidades
                            WHERE usuario_id = p_usuario
                              AND proveedor = 'google'
                        )
                        AND EXISTS (
                            SELECT 1
                            FROM public.usuario_sesiones
                            WHERE jti_hash = p_sesion
                              AND usuario_id = p_usuario
                              AND creado_en >
                                  clock_timestamp()
                                  - interval '10 minutes'
                        )
                    )
                )
                OR public.usuario_permiso_vigente(
                    p_usuario,
                    'plataforma.seguridad.administrar'
                )
                OR EXISTS (
                    SELECT 1
                    FROM public.usuario_roles ur
                    JOIN public.roles r
                      ON r.id = ur.rol_id
                    WHERE ur.usuario_id = p_usuario
                      AND r.codigo = 'admin'
                )
            THEN
                RETURN false;
            END IF;
        ELSE
            IF NOT public.usuario_sesion_vigente(
                p_usuario,p_version,p_sesion,true
            ) THEN
                RETURN false;
            END IF;
        END IF;
    ELSE
        IF NOT EXISTS (
            SELECT 1
            FROM public.usuario_factores_mfa
            WHERE usuario_id = p_usuario
              AND verificado_en IS NOT NULL
              AND verificado_en <= statement_timestamp()
              AND revocado_en IS NULL
        ) THEN
            RETURN false;
        END IF;
    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.usuario_desafios_mfa
    SET revocado_en = v_ahora
    WHERE sesion_hash = p_sesion
      AND operacion = p_operacion
      AND utilizado_en IS NULL
      AND revocado_en IS NULL;

    INSERT INTO public.usuario_desafios_mfa (
        desafio_hash,
        sesion_hash,
        operacion,
        registro_inicial,
        creado_en,
        expira_en
    )
    VALUES (
        p_desafio,
        p_sesion,
        p_operacion,
        v_inicial,
        v_ahora,
        v_ahora + interval '5 minutes'
    );

    RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalizar_desafio_mfa(p_usuario bigint, p_version bigint, p_sesion text, p_operacion text, p_desafio text, p_credencial bytea, p_clave_publica bytea, p_contador_anterior bigint, p_contador_nuevo bigint, p_nueva_sesion text)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_ahora timestamptz;
    v_factor bigint;
    v_inicial boolean;
    v_expiracion timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_operacion IS NULL
        OR p_operacion NOT IN (
            'registrar_factor',
            'verificar_factor'
        )
        OR p_desafio IS NULL
        OR p_desafio !~ '^[0-9a-f]{64}$'
        OR p_credencial IS NULL
        OR octet_length(p_credencial)
            NOT BETWEEN 1 AND 1024
        OR p_contador_nuevo IS NULL
        OR p_contador_nuevo
            NOT BETWEEN 0 AND 4294967295
    THEN
        RETURN NULL;
    END IF;

    IF p_operacion = 'verificar_factor' THEN
        IF p_nueva_sesion IS NULL
            OR p_nueva_sesion !~ '^[0-9a-f]{64}$'
            OR p_nueva_sesion = p_sesion
        THEN
            RETURN NULL;
        END IF;
    ELSIF p_nueva_sesion IS NOT NULL THEN
        RETURN NULL;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,
        p_version,
        p_sesion,
        false
    ) THEN
        RETURN NULL;
    END IF;

    SELECT expira_en INTO v_expiracion
    FROM public.usuario_sesiones
    WHERE jti_hash = p_sesion
      AND usuario_id = p_usuario
      AND session_version = p_version
      AND revocado_en IS NULL
      AND expira_en > clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT registro_inicial INTO v_inicial
    FROM public.usuario_desafios_mfa
    WHERE desafio_hash = p_desafio
      AND sesion_hash = p_sesion
      AND operacion = p_operacion
      AND utilizado_en IS NULL
      AND revocado_en IS NULL
      AND expira_en > clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF p_operacion = 'registrar_factor' THEN

        IF v_inicial THEN
            IF EXISTS (
                SELECT 1
                FROM public.usuario_factores_mfa
                WHERE usuario_id = p_usuario
            )
            OR public.usuario_permiso_vigente(
                    p_usuario,
                    'plataforma.seguridad.administrar'
                )
            OR EXISTS (
                SELECT 1
                FROM public.usuario_roles ur
                JOIN public.roles r
                  ON r.id = ur.rol_id
                WHERE ur.usuario_id = p_usuario
                  AND r.codigo = 'admin'
            ) THEN
                RETURN NULL;
            END IF;
        ELSE
            IF NOT public.usuario_sesion_vigente(
                p_usuario,p_version,p_sesion,true
            ) THEN
                RETURN NULL;
            END IF;
        END IF;

        IF p_clave_publica IS NULL
            OR octet_length(p_clave_publica)
                NOT BETWEEN 1 AND 4096
            OR p_contador_anterior IS NOT NULL
        THEN
            RETURN NULL;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.usuario_factores_mfa
            WHERE credencial_id = p_credencial
        ) THEN
            RETURN NULL;
        END IF;

        v_ahora := clock_timestamp();

        INSERT INTO public.usuario_factores_mfa (
            usuario_id,
            credencial_id,
            clave_publica,
            contador,
            creado_en,
            verificado_en
        )
        VALUES (
            p_usuario,
            p_credencial,
            p_clave_publica,
            p_contador_nuevo,
            v_ahora,
            v_ahora
        )
        RETURNING id INTO v_factor;

    ELSE

        IF p_clave_publica IS NULL
            OR octet_length(p_clave_publica)
                NOT BETWEEN 1 AND 4096
            OR p_contador_anterior IS NULL
            OR p_contador_anterior
                NOT BETWEEN 0 AND 4294967295
            OR NOT (
                (
                    p_contador_anterior = 0
                    AND p_contador_nuevo = 0
                )
                OR p_contador_nuevo >
                    p_contador_anterior
            )
        THEN
            RETURN NULL;
        END IF;

        v_ahora := clock_timestamp();

        UPDATE public.usuario_factores_mfa
        SET contador = p_contador_nuevo,
            ultimo_uso_en = v_ahora
        WHERE usuario_id = p_usuario
          AND credencial_id = p_credencial
          AND clave_publica = p_clave_publica
          AND contador = p_contador_anterior
          AND verificado_en IS NOT NULL
          AND verificado_en <= v_ahora
          AND revocado_en IS NULL
        RETURNING id INTO v_factor;

        IF NOT FOUND THEN
            RETURN NULL;
        END IF;

    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.usuario_desafios_mfa
    SET utilizado_en = v_ahora
    WHERE desafio_hash = p_desafio
      AND sesion_hash = p_sesion
      AND operacion = p_operacion
      AND utilizado_en IS NULL
      AND revocado_en IS NULL
      AND expira_en > v_ahora;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Desafio MFA no disponible';
    END IF;

    -- Registrar un factor adicional no prolonga
    -- automaticamente la acreditacion MFA.

    IF p_operacion = 'verificar_factor' THEN

        UPDATE public.usuario_sesiones
        SET revocado_en = v_ahora
        WHERE jti_hash = p_sesion
          AND usuario_id = p_usuario
          AND session_version = p_version
          AND revocado_en IS NULL
          AND expira_en > v_ahora;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Sesion MFA no disponible';
        END IF;

        UPDATE public.usuario_desafios_mfa
        SET revocado_en = v_ahora
        WHERE sesion_hash = p_sesion
          AND utilizado_en IS NULL
          AND revocado_en IS NULL;

        INSERT INTO public.usuario_sesiones (
            jti_hash,
            usuario_id,
            session_version,
            creado_en,
            expira_en,
            mfa_factor_id,
            mfa_verificado_en
        )
        VALUES (
            p_nueva_sesion,
            p_usuario,
            p_version,
            v_ahora,
            v_expiracion,
            v_factor,
            v_ahora
        );

    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,
        usuario_objetivo_id,
        recurso_tipo,
        recurso_id,
        evento,
        resultado
    )
    VALUES (
        p_usuario,
        p_usuario,
        'factor_mfa',
        v_factor::text,
        CASE p_operacion
            WHEN 'registrar_factor'
                THEN 'mfa.factor_registrado'
            ELSE 'mfa.factor_verificado'
        END,
        'exitoso'
    );

    RETURN v_factor;
END;
$function$;

-- 6. Auditoria sin empresa.
ALTER TABLE public.auditoria_seguridad
    DROP COLUMN empresa_id;

-- 7. Roles sin alcance y sin roles de empresa.
DROP POLICY usuario_roles_registro_basico ON public.usuario_roles;

CREATE POLICY usuario_roles_registro_basico
ON public.usuario_roles
FOR INSERT
TO PUBLIC
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.roles r
        WHERE r.id = rol_id
          AND r.codigo = 'usuario'
          AND r.activo = true
    )
);

ALTER TABLE public.usuario_roles
    DROP CONSTRAINT usuario_roles_alcance_fk,
    DROP COLUMN alcance;

DROP TABLE
    public.empresa_miembro_roles,
    public.empresa_miembros,
    public.empresas;

DELETE FROM public.roles
WHERE codigo IN ('empresa_admin','empresa_operador','empresa_lector');

DELETE FROM public.permisos
WHERE codigo LIKE 'empresa.%'
   OR codigo = 'plataforma.empresas.verificar';

ALTER TABLE public.roles
    DROP CONSTRAINT roles_id_alcance_uq,
    DROP CONSTRAINT roles_alcance_check,
    DROP COLUMN alcance;

COMMIT;
