-- Fase 1 del acceso unificado (una sola constructora).
-- Solo agrega y corrige: no elimina tablas ni datos.
--
-- 1. Invitaciones: el motor ya existia, pero el usuario
--    de autenticacion no tenia permisos para usarlo.
--    Las funciones pasan a SECURITY DEFINER: cada una
--    valida por dentro la sesion, el permiso y el destino.
-- 2. Seguridad del dispositivo: una cuenta que entra
--    solo con Google puede registrar su primer factor
--    si inicio sesion hace menos de 10 minutos.

BEGIN;

ALTER FUNCTION public.emitir_invitacion(
    bigint,bigint,text,text,bigint,text,text,text
) SECURITY DEFINER;

ALTER FUNCTION public.aceptar_invitacion(
    bigint,bigint,text,text
) SECURITY DEFINER;

ALTER FUNCTION public.revocar_invitacion(
    bigint,bigint,text,bigint
) SECURITY DEFINER;

REVOKE ALL ON FUNCTION
    public.emitir_invitacion(
        bigint,bigint,text,text,bigint,text,text,text
    ),
    public.aceptar_invitacion(bigint,bigint,text,text),
    public.revocar_invitacion(bigint,bigint,text,bigint)
FROM PUBLIC, inmo_comercial;

GRANT EXECUTE ON FUNCTION
    public.emitir_invitacion(
        bigint,bigint,text,text,bigint,text,text,text
    ),
    public.aceptar_invitacion(bigint,bigint,text,text),
    public.revocar_invitacion(bigint,bigint,text,bigint)
TO inmo_autenticacion;

-- Lectura del estado de invitaciones (pantalla Accesos
-- y comprobacion previa al inicio con Google).
GRANT SELECT ON public.invitaciones
TO inmo_autenticacion;

CREATE OR REPLACE FUNCTION public.emitir_desafio_mfa(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_operacion text,
    p_desafio text,
    p_password_verificado text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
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
                    'plataforma.seguridad.administrar',
                    NULL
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
$func$;

COMMIT;
