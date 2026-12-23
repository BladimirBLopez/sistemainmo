-- Verificación del administrador sin depender del celular con huella.
--
-- Como Google, Microsoft o un banco, el paso 2 del ingreso ahora
-- acepta tres formas:
--   1. "app": el código de 6 números de una app de códigos
--      (Google Authenticator, Microsoft Authenticator...). Sirve
--      en cualquier computadora.
--   2. "webauthn": la huella o llave (lo que ya existía).
--   3. "respaldo": 10 códigos de un solo uso, por si se pierde
--      el celular.
-- "Recordar este equipo 30 días" ya existía y sirve con las tres.
--
-- El secreto de la app se guarda cifrado (lo cifra el servidor);
-- los códigos de respaldo se guardan solo como HMAC.

BEGIN;

-- 1. Tipos de factor -------------------------------------------------

ALTER TABLE public.usuario_factores_mfa
    ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'webauthn',
    ADD COLUMN IF NOT EXISTS secreto_cifrado bytea,
    ADD COLUMN IF NOT EXISTS ultimo_paso bigint;

ALTER TABLE public.usuario_factores_mfa
    ALTER COLUMN clave_publica DROP NOT NULL;

ALTER TABLE public.usuario_factores_mfa
    DROP CONSTRAINT IF EXISTS usuario_factores_mfa_tipo_check;

ALTER TABLE public.usuario_factores_mfa
    ADD CONSTRAINT usuario_factores_mfa_tipo_check CHECK (
        (tipo = 'webauthn' AND clave_publica IS NOT NULL
            AND secreto_cifrado IS NULL AND ultimo_paso IS NULL)
        OR (tipo = 'app' AND clave_publica IS NULL
            AND secreto_cifrado IS NOT NULL AND ultimo_paso IS NOT NULL
            AND octet_length(secreto_cifrado) BETWEEN 29 AND 256
            AND ultimo_paso >= 0)
        OR (tipo = 'respaldo' AND clave_publica IS NULL
            AND secreto_cifrado IS NULL AND ultimo_paso IS NULL)
    );

-- Un solo grupo de códigos de respaldo vivo por persona.
CREATE UNIQUE INDEX IF NOT EXISTS usuario_factores_mfa_respaldo_uq
    ON public.usuario_factores_mfa (usuario_id)
    WHERE tipo = 'respaldo' AND revocado_en IS NULL;

-- 2. App de códigos a medio activar (hasta 10 minutos) --------------

CREATE TABLE IF NOT EXISTS public.usuario_app_pendiente (
    sesion_hash text PRIMARY KEY CHECK (sesion_hash ~ '^[0-9a-f]{64}$'),
    usuario_id bigint NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    secreto_cifrado bytea NOT NULL CHECK (octet_length(secreto_cifrado) BETWEEN 29 AND 256),
    registro_inicial boolean NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS usuario_app_pendiente_usuario_idx
    ON public.usuario_app_pendiente (usuario_id);

-- 3. Códigos de respaldo ---------------------------------------------

CREATE TABLE IF NOT EXISTS public.usuario_codigos_respaldo (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    factor_id bigint NOT NULL REFERENCES public.usuario_factores_mfa(id) ON DELETE CASCADE,
    codigo_hash text NOT NULL CHECK (codigo_hash ~ '^[0-9a-f]{64}$'),
    creado_en timestamptz NOT NULL DEFAULT now(),
    usado_en timestamptz,
    UNIQUE (factor_id, codigo_hash)
);

REVOKE ALL ON public.usuario_app_pendiente, public.usuario_codigos_respaldo FROM PUBLIC;

-- 4. El rol de administrador se gana con un factor real -------------
--    (la app o la huella), nunca con los códigos de respaldo.

CREATE OR REPLACE FUNCTION public.otorgar_admin_con_huella(p_usuario bigint, p_actor bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF p_usuario IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.usuario_factores_mfa
        WHERE usuario_id = p_usuario AND tipo <> 'respaldo'
          AND verificado_en IS NOT NULL AND revocado_en IS NULL
    ) OR NOT EXISTS (
        SELECT 1 FROM public.administradores
        WHERE usuario_id = p_usuario AND estado = 'activo'
    ) THEN
        RETURN false;
    END IF;

    INSERT INTO public.usuario_roles (usuario_id, rol_id, asignado_por)
    SELECT p_usuario, r.id, p_actor FROM public.roles r WHERE r.codigo = 'admin' AND r.activo
    ON CONFLICT DO NOTHING;

    RETURN true;
END
$func$;

CREATE OR REPLACE FUNCTION public.administrador_registro_huella()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF NEW.tipo <> 'respaldo'
       AND NEW.verificado_en IS NOT NULL AND NEW.revocado_en IS NULL
       AND NOT EXISTS (
           SELECT 1 FROM public.usuario_roles ur JOIN public.roles r ON r.id = ur.rol_id
           WHERE ur.usuario_id = NEW.usuario_id AND r.codigo = 'admin'
       )
       AND public.otorgar_admin_con_huella(NEW.usuario_id, NULL) THEN
        INSERT INTO public.auditoria_seguridad (
            usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
        ) VALUES (
            NEW.usuario_id, 'administrador', NEW.usuario_id::text,
            'administrador.huella_registrada', 'exitoso'
        );
    END IF;

    RETURN NEW;
END
$func$;

-- 5. Funciones internas ----------------------------------------------

-- ¿Puede esta sesión agregar su primer factor? Mismas reglas que la
-- huella: con contraseña la confirma; con Google, entró hace menos
-- de 10 minutos. Quien ya es admin no "empieza de cero".
CREATE OR REPLACE FUNCTION public.mfa_puede_registro_inicial(
    p_usuario bigint, p_sesion text, p_password_verificado text
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $func$
    SELECT NOT EXISTS (
            SELECT 1 FROM public.usuario_factores_mfa WHERE usuario_id = p_usuario
        )
        AND NOT public.usuario_permiso_vigente(p_usuario, 'plataforma.seguridad.administrar')
        AND NOT EXISTS (
            SELECT 1 FROM public.usuario_roles ur JOIN public.roles r ON r.id = ur.rol_id
            WHERE ur.usuario_id = p_usuario AND r.codigo = 'admin'
        )
        AND (
            (
                p_password_verificado IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM public.usuarios
                    WHERE id = p_usuario AND password_hash = p_password_verificado
                )
            )
            OR (
                p_password_verificado IS NULL
                AND EXISTS (
                    SELECT 1 FROM public.usuarios
                    WHERE id = p_usuario AND password_hash IS NULL
                )
                AND EXISTS (
                    SELECT 1 FROM public.usuario_identidades
                    WHERE usuario_id = p_usuario AND proveedor = 'google'
                )
                AND EXISTS (
                    SELECT 1 FROM public.usuario_sesiones
                    WHERE jti_hash = p_sesion AND usuario_id = p_usuario
                      AND creado_en > clock_timestamp() - interval '10 minutes'
                )
            )
        );
$func$;

-- Cambia la sesión por una nueva ya verificada (igual que la huella).
CREATE OR REPLACE FUNCTION public.mfa_rotar_sesion(
    p_usuario bigint, p_version bigint, p_sesion text,
    p_factor bigint, p_nueva_sesion text
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_ahora timestamptz := clock_timestamp();
    v_expira timestamptz;
BEGIN
    IF p_nueva_sesion IS NULL OR p_nueva_sesion !~ '^[0-9a-f]{64}$'
       OR p_nueva_sesion = p_sesion THEN
        RETURN false;
    END IF;

    UPDATE public.usuario_sesiones
    SET revocado_en = v_ahora
    WHERE jti_hash = p_sesion AND usuario_id = p_usuario
      AND session_version = p_version
      AND revocado_en IS NULL AND expira_en > v_ahora
    RETURNING expira_en INTO v_expira;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    UPDATE public.usuario_desafios_mfa
    SET revocado_en = v_ahora
    WHERE sesion_hash = p_sesion AND utilizado_en IS NULL AND revocado_en IS NULL;

    DELETE FROM public.usuario_app_pendiente WHERE sesion_hash = p_sesion;

    INSERT INTO public.usuario_sesiones (
        jti_hash, usuario_id, session_version, creado_en, expira_en,
        mfa_factor_id, mfa_verificado_en
    ) VALUES (
        p_nueva_sesion, p_usuario, p_version, v_ahora, v_expira, p_factor, v_ahora
    );

    RETURN true;
END
$func$;

REVOKE ALL ON FUNCTION public.mfa_puede_registro_inicial(bigint, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mfa_rotar_sesion(bigint, bigint, text, bigint, text) FROM PUBLIC;

-- 6. Activar la app de códigos ---------------------------------------

-- Paso 1: guarda el secreto nuevo (cifrado) para esta sesión.
CREATE OR REPLACE FUNCTION public.iniciar_app_mfa(
    p_usuario bigint, p_version bigint, p_sesion text,
    p_secreto bytea, p_password_verificado text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inicial boolean;
BEGIN
    IF p_secreto IS NULL OR octet_length(p_secreto) NOT BETWEEN 29 AND 256 THEN
        RETURN false;
    END IF;

    PERFORM id FROM public.usuarios WHERE id = p_usuario FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false) THEN
        RETURN false;
    END IF;

    v_inicial := NOT EXISTS (
        SELECT 1 FROM public.usuario_factores_mfa WHERE usuario_id = p_usuario
    );

    IF v_inicial THEN
        IF NOT public.mfa_puede_registro_inicial(p_usuario, p_sesion, p_password_verificado) THEN
            RETURN false;
        END IF;
    ELSIF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, true) THEN
        RETURN false;
    END IF;

    DELETE FROM public.usuario_app_pendiente
    WHERE usuario_id = p_usuario OR expira_en <= clock_timestamp();

    INSERT INTO public.usuario_app_pendiente (
        sesion_hash, usuario_id, secreto_cifrado, registro_inicial, expira_en
    ) VALUES (
        p_sesion, p_usuario, p_secreto, v_inicial, clock_timestamp() + interval '10 minutes'
    );

    RETURN true;
END
$func$;

-- Secreto a medio activar de esta sesión (para comprobar el código).
CREATE OR REPLACE FUNCTION public.leer_app_pendiente(
    p_usuario bigint, p_version bigint, p_sesion text
)
RETURNS bytea
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
    SELECT p.secreto_cifrado
    FROM public.usuario_app_pendiente p
    WHERE p.sesion_hash = p_sesion AND p.usuario_id = p_usuario
      AND p.expira_en > clock_timestamp()
      AND public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false);
$func$;

-- Paso 2: el código fue correcto. Guarda la app como factor
-- (reemplaza a la anterior, si había) y deja la sesión verificada.
CREATE OR REPLACE FUNCTION public.confirmar_app_mfa(
    p_usuario bigint, p_version bigint, p_sesion text,
    p_secreto bytea, p_paso bigint, p_nueva_sesion text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inicial boolean;
    v_factor bigint;
    v_ahora timestamptz;
BEGIN
    IF p_paso IS NULL OR p_paso < 0 OR p_secreto IS NULL THEN
        RETURN NULL;
    END IF;

    PERFORM id FROM public.usuarios WHERE id = p_usuario FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false) THEN
        RETURN NULL;
    END IF;

    SELECT registro_inicial INTO v_inicial
    FROM public.usuario_app_pendiente
    WHERE sesion_hash = p_sesion AND usuario_id = p_usuario
      AND secreto_cifrado = p_secreto AND expira_en > clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_inicial THEN
        -- Nadie agregó otro factor mientras tanto.
        IF EXISTS (SELECT 1 FROM public.usuario_factores_mfa WHERE usuario_id = p_usuario)
           OR EXISTS (
               SELECT 1 FROM public.usuario_roles ur JOIN public.roles r ON r.id = ur.rol_id
               WHERE ur.usuario_id = p_usuario AND r.codigo = 'admin'
           ) THEN
            RETURN NULL;
        END IF;
    ELSIF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, true) THEN
        RETURN NULL;
    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.usuario_factores_mfa
    SET revocado_en = v_ahora
    WHERE usuario_id = p_usuario AND tipo = 'app' AND revocado_en IS NULL;

    INSERT INTO public.usuario_factores_mfa (
        usuario_id, tipo, credencial_id, secreto_cifrado, ultimo_paso,
        contador, creado_en, verificado_en
    ) VALUES (
        p_usuario, 'app', uuid_send(gen_random_uuid()), p_secreto, p_paso,
        0, v_ahora, v_ahora
    )
    RETURNING id INTO v_factor;

    DELETE FROM public.usuario_app_pendiente WHERE usuario_id = p_usuario;

    IF NOT public.mfa_rotar_sesion(p_usuario, p_version, p_sesion, v_factor, p_nueva_sesion) THEN
        RAISE EXCEPTION 'Sesion MFA no disponible';
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_usuario, p_usuario, 'factor_mfa', v_factor::text, 'mfa.app_registrada', 'exitoso'
    );

    RETURN v_factor;
END
$func$;

-- 7. Entrar con un código (de la app o de respaldo) ------------------

CREATE OR REPLACE FUNCTION public.verificar_codigo_mfa(
    p_usuario bigint, p_version bigint, p_sesion text,
    p_factor bigint, p_paso bigint, p_codigo_hash text,
    p_nueva_sesion text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_factor bigint;
    v_ahora timestamptz;
    v_evento text;
BEGIN
    PERFORM id FROM public.usuarios WHERE id = p_usuario FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false) THEN
        RETURN NULL;
    END IF;

    v_ahora := clock_timestamp();

    IF p_factor IS NOT NULL AND p_paso IS NOT NULL AND p_codigo_hash IS NULL THEN
        -- App: cada código sirve una sola vez (paso mayor al último).
        UPDATE public.usuario_factores_mfa
        SET ultimo_paso = p_paso, ultimo_uso_en = v_ahora
        WHERE id = p_factor AND usuario_id = p_usuario AND tipo = 'app'
          AND verificado_en IS NOT NULL AND verificado_en <= v_ahora
          AND revocado_en IS NULL AND ultimo_paso < p_paso
        RETURNING id INTO v_factor;
        v_evento := 'mfa.app_verificada';
    ELSIF p_factor IS NULL AND p_paso IS NULL
          AND p_codigo_hash ~ '^[0-9a-f]{64}$' THEN
        UPDATE public.usuario_codigos_respaldo c
        SET usado_en = v_ahora
        FROM public.usuario_factores_mfa f
        WHERE c.factor_id = f.id AND f.usuario_id = p_usuario
          AND f.tipo = 'respaldo' AND f.verificado_en IS NOT NULL
          AND f.revocado_en IS NULL
          AND c.codigo_hash = p_codigo_hash AND c.usado_en IS NULL
        RETURNING f.id INTO v_factor;

        IF v_factor IS NOT NULL THEN
            UPDATE public.usuario_factores_mfa SET ultimo_uso_en = v_ahora WHERE id = v_factor;
        END IF;
        v_evento := 'mfa.respaldo_usado';
    ELSE
        RETURN NULL;
    END IF;

    IF v_factor IS NULL THEN
        RETURN NULL;
    END IF;

    IF NOT public.mfa_rotar_sesion(p_usuario, p_version, p_sesion, v_factor, p_nueva_sesion) THEN
        RAISE EXCEPTION 'Sesion MFA no disponible';
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_usuario, p_usuario, 'factor_mfa', v_factor::text, v_evento, 'exitoso'
    );

    RETURN v_factor;
END
$func$;

-- 8. Crear (o volver a crear) los 10 códigos de respaldo ------------
--    Pide haber confirmado hace poco. Los anteriores dejan de servir.

CREATE OR REPLACE FUNCTION public.generar_codigos_respaldo(
    p_usuario bigint, p_version bigint, p_sesion text, p_hashes text[]
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_factor bigint;
    v_ahora timestamptz;
BEGIN
    IF p_hashes IS NULL OR cardinality(p_hashes) <> 10
       OR EXISTS (SELECT 1 FROM unnest(p_hashes) h WHERE h IS NULL OR h !~ '^[0-9a-f]{64}$')
       OR (SELECT count(DISTINCT h) FROM unnest(p_hashes) h) <> 10 THEN
        RETURN NULL;
    END IF;

    PERFORM id FROM public.usuarios WHERE id = p_usuario FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, true)
       OR NOT EXISTS (
           SELECT 1 FROM public.usuario_factores_mfa
           WHERE usuario_id = p_usuario AND tipo <> 'respaldo'
             AND verificado_en IS NOT NULL AND revocado_en IS NULL
       ) THEN
        RETURN NULL;
    END IF;

    v_ahora := clock_timestamp();

    SELECT id INTO v_factor
    FROM public.usuario_factores_mfa
    WHERE usuario_id = p_usuario AND tipo = 'respaldo' AND revocado_en IS NULL
    FOR UPDATE;

    IF v_factor IS NULL THEN
        INSERT INTO public.usuario_factores_mfa (
            usuario_id, tipo, credencial_id, contador, creado_en, verificado_en
        ) VALUES (
            p_usuario, 'respaldo', uuid_send(gen_random_uuid()), 0, v_ahora, v_ahora
        )
        RETURNING id INTO v_factor;
    END IF;

    DELETE FROM public.usuario_codigos_respaldo WHERE factor_id = v_factor;

    INSERT INTO public.usuario_codigos_respaldo (factor_id, codigo_hash, creado_en)
    SELECT v_factor, h, v_ahora FROM unnest(p_hashes) h;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_usuario, p_usuario, 'factor_mfa', v_factor::text, 'mfa.respaldo_generado', 'exitoso'
    );

    RETURN 10;
END
$func$;

-- 9. Estado para la pantalla de Seguridad ----------------------------

CREATE OR REPLACE FUNCTION public.estado_metodos_mfa(
    p_usuario bigint, p_version bigint, p_sesion text
)
RETURNS TABLE (app boolean, huellas integer, respaldo_restantes integer, recordados integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
    SELECT
        EXISTS (
            SELECT 1 FROM public.usuario_factores_mfa
            WHERE usuario_id = p_usuario AND tipo = 'app'
              AND verificado_en IS NOT NULL AND revocado_en IS NULL
        ),
        (
            SELECT count(*)::int FROM public.usuario_factores_mfa
            WHERE usuario_id = p_usuario AND tipo = 'webauthn'
              AND verificado_en IS NOT NULL AND revocado_en IS NULL
        ),
        (
            SELECT count(*)::int
            FROM public.usuario_codigos_respaldo c
            JOIN public.usuario_factores_mfa f ON f.id = c.factor_id
            WHERE f.usuario_id = p_usuario AND f.tipo = 'respaldo'
              AND f.revocado_en IS NULL AND c.usado_en IS NULL
        ),
        (
            SELECT count(*)::int
            FROM public.usuario_dispositivos_confiables d
            JOIN public.usuarios u ON u.id = d.usuario_id
            WHERE d.usuario_id = p_usuario AND d.revocado_en IS NULL
              AND d.expira_en > now() AND d.session_version = u.session_version
        )
    WHERE public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false);
$func$;

-- 10. Olvidar los equipos recordados ----------------------------------

CREATE OR REPLACE FUNCTION public.olvidar_dispositivos_mfa(
    p_usuario bigint, p_version bigint, p_sesion text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_total integer;
BEGIN
    IF NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion, false) THEN
        RETURN NULL;
    END IF;

    UPDATE public.usuario_dispositivos_confiables
    SET revocado_en = now()
    WHERE usuario_id = p_usuario AND revocado_en IS NULL;

    GET DIAGNOSTICS v_total = ROW_COUNT;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, evento, resultado
    ) VALUES (p_usuario, p_usuario, 'mfa.dispositivos_olvidados', 'exitoso');

    RETURN v_total;
END
$func$;

REVOKE ALL ON FUNCTION public.iniciar_app_mfa(bigint, bigint, text, bytea, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.leer_app_pendiente(bigint, bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.confirmar_app_mfa(bigint, bigint, text, bytea, bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verificar_codigo_mfa(bigint, bigint, text, bigint, bigint, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generar_codigos_respaldo(bigint, bigint, text, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.estado_metodos_mfa(bigint, bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.olvidar_dispositivos_mfa(bigint, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.iniciar_app_mfa(bigint, bigint, text, bytea, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.leer_app_pendiente(bigint, bigint, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.confirmar_app_mfa(bigint, bigint, text, bytea, bigint, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.verificar_codigo_mfa(bigint, bigint, text, bigint, bigint, text, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.generar_codigos_respaldo(bigint, bigint, text, text[]) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.estado_metodos_mfa(bigint, bigint, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.olvidar_dispositivos_mfa(bigint, bigint, text) TO inmo_autenticacion;

COMMIT;
