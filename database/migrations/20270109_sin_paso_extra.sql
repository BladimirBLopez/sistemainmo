-- Se quita el paso 2 del administrador (huella, llave, app de
-- códigos y códigos de respaldo), por pedido del dueño: los
-- administradores entran con Google o con su contraseña, como todos.
--
-- Qué sigue protegiendo el panel:
--   * solo entra quien tiene ficha de administrador activa;
--   * agregar o quitar administradores y dar contraseñas siguen
--     siendo cosa de administradores;
--   * sesiones con vencimiento, límite de intentos y bloqueo.
--
-- Cambios:
--   1. El rol de administrador llega al vincular su ficha (antes,
--      al registrar la huella). Los administradores activos que
--      esperaban ese paso reciben su rol ahora.
--   2. Las reglas de sesión y de autorización ya no piden el paso 2.
--   3. Se borran las tablas y funciones del paso 2. Solo guardaban
--      llaves de huella, secretos de la app y equipos recordados:
--      ningún dato del negocio.

BEGIN;

-- 1. Rol de administrador ----------------------------------------------

CREATE OR REPLACE FUNCTION public.otorgar_rol_admin(p_usuario bigint, p_actor bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF p_usuario IS NULL OR NOT EXISTS (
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

REVOKE ALL ON FUNCTION public.otorgar_rol_admin(bigint, bigint) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.vincular_administrador_por_correo(p_usuario bigint)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_admin bigint;
BEGIN
    UPDATE public.administradores a
    SET usuario_id = p_usuario, actualizado_en = now()
    FROM public.usuarios u
    WHERE u.id = p_usuario
      AND u.estado = 'activo'
      AND u.email_verificado_en IS NOT NULL
      AND a.email = lower(btrim(u.email))
      AND a.estado = 'activo'
      AND a.usuario_id IS NULL
    RETURNING a.id INTO v_admin;

    IF v_admin IS NULL THEN
        RETURN 0;
    END IF;

    PERFORM public.otorgar_rol_admin(p_usuario, NULL);

    INSERT INTO public.auditoria_seguridad (
        usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_usuario, 'administrador', v_admin::text, 'perfil.vinculado_por_correo', 'exitoso'
    );

    RETURN 1;
END
$func$;

CREATE OR REPLACE FUNCTION public.agregar_administrador(
    p_actor bigint, p_version bigint, p_sesion_hash text, p_nombre text, p_email text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_email text := lower(btrim(p_email));
    v_admin bigint;
    v_usuario bigint;
BEGIN
    IF NOT public.administrador_confirmado(p_actor, p_version, p_sesion_hash) THEN
        RETURN 'sin_confirmar';
    END IF;

    IF EXISTS (SELECT 1 FROM public.administradores WHERE email = v_email AND estado = 'activo') THEN
        RETURN 'ya_existe';
    END IF;

    INSERT INTO public.administradores (nombre, email, creado_por)
    VALUES (btrim(p_nombre), v_email, p_actor)
    ON CONFLICT (email) DO UPDATE
        SET estado = 'activo', nombre = excluded.nombre, actualizado_en = now()
    RETURNING id, usuario_id INTO v_admin, v_usuario;

    -- Si ya tiene cuenta, se une a la lista y recibe el rol ya.
    IF v_usuario IS NULL THEN
        SELECT id INTO v_usuario FROM public.usuarios
        WHERE lower(btrim(email)) = v_email AND estado = 'activo'
          AND email_verificado_en IS NOT NULL;
        IF v_usuario IS NOT NULL THEN
            UPDATE public.administradores SET usuario_id = v_usuario WHERE id = v_admin;
        END IF;
    END IF;

    PERFORM public.otorgar_rol_admin(v_usuario, p_actor);

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_actor, v_usuario, 'administrador', v_admin::text, 'administrador.agregado', 'exitoso'
    );

    RETURN 'agregado';
END
$func$;

CREATE OR REPLACE FUNCTION public.cambiar_estado_administrador(
    p_actor bigint, p_version bigint, p_sesion_hash text, p_admin bigint, p_activo boolean
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_usuario bigint;
BEGIN
    IF NOT public.administrador_confirmado(p_actor, p_version, p_sesion_hash) THEN
        RETURN 'sin_confirmar';
    END IF;

    SELECT usuario_id INTO v_usuario
    FROM public.administradores WHERE id = p_admin FOR UPDATE;

    IF NOT FOUND THEN
        RETURN 'no_existe';
    END IF;

    IF NOT p_activo THEN
        IF v_usuario = p_actor THEN
            RETURN 'es_usted';
        END IF;
        IF (SELECT count(*) FROM public.administradores
            WHERE estado = 'activo' AND id <> p_admin) = 0 THEN
            RETURN 'ultimo';
        END IF;
    END IF;

    UPDATE public.administradores
    SET estado = CASE WHEN p_activo THEN 'activo' ELSE 'inactivo' END,
        actualizado_en = now()
    WHERE id = p_admin;

    IF v_usuario IS NOT NULL THEN
        IF p_activo THEN
            PERFORM public.otorgar_rol_admin(v_usuario, p_actor);
        ELSE
            DELETE FROM public.usuario_roles ur
            USING public.roles r
            WHERE ur.usuario_id = v_usuario AND ur.rol_id = r.id AND r.codigo = 'admin';
            -- Cierra todas sus sesiones.
            UPDATE public.usuarios
            SET session_version = session_version + 1
            WHERE id = v_usuario;
        END IF;
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_actor, v_usuario, 'administrador', p_admin::text,
        CASE WHEN p_activo THEN 'administrador.activado' ELSE 'administrador.desactivado' END,
        'exitoso'
    );

    RETURN 'ok';
END
$func$;

-- Quienes ya tenían ficha activa y cuenta vinculada (esperaban el
-- paso 2) reciben su rol ahora.
INSERT INTO public.usuario_roles (usuario_id, rol_id)
SELECT a.usuario_id, r.id
FROM public.administradores a
JOIN public.usuarios u ON u.id = a.usuario_id AND u.estado = 'activo'
CROSS JOIN public.roles r
WHERE a.estado = 'activo' AND r.codigo = 'admin' AND r.activo
ON CONFLICT DO NOTHING;

-- 2. Reglas de sesión y autorización ------------------------------------

-- El último parámetro ya no se usa: se mantiene para no cambiar las
-- más de 40 funciones que llaman a esta regla.
CREATE OR REPLACE FUNCTION public.usuario_sesion_vigente(
    p_usuario_id bigint, p_version bigint, p_sesion_hash text, p_requiere_mfa boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $func$
    SELECT EXISTS (
        SELECT 1
        FROM public.usuarios u
        JOIN public.usuario_sesiones s ON s.usuario_id = u.id
        WHERE u.id = p_usuario_id
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND u.session_version = p_version
          AND s.session_version = u.session_version
          AND s.jti_hash = p_sesion_hash
          AND s.revocado_en IS NULL
          AND s.expira_en > statement_timestamp()
    );
$func$;

CREATE OR REPLACE FUNCTION public.usuario_autorizacion_vigente(
    p_usuario_id bigint, p_version bigint, p_sesion_hash text, p_permiso text
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $func$
    SELECT public.usuario_sesion_vigente(p_usuario_id, p_version, p_sesion_hash, false)
       AND public.usuario_permiso_vigente(p_usuario_id, p_permiso);
$func$;

CREATE OR REPLACE FUNCTION public.administrador_confirmado(
    p_actor bigint, p_version bigint, p_sesion_hash text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
    SELECT public.usuario_autorizacion_vigente(
        p_actor, p_version, p_sesion_hash, 'plataforma.seguridad.administrar');
$func$;

CREATE OR REPLACE FUNCTION public.invalidar_acceso_usuario(p_usuario bigint, p_fecha timestamptz)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $func$
BEGIN
    UPDATE public.usuarios
    SET session_version = session_version + 1,
        actualizado_en = p_fecha
    WHERE id = p_usuario;

    UPDATE public.usuario_sesiones
    SET revocado_en = p_fecha
    WHERE usuario_id = p_usuario
      AND revocado_en IS NULL;

    UPDATE public.usuario_tokens
    SET revocado_en = p_fecha
    WHERE usuario_id = p_usuario
      AND utilizado_en IS NULL
      AND revocado_en IS NULL;
END;
$func$;

-- 3. Lo que era del paso 2 ----------------------------------------------

DROP TRIGGER IF EXISTS administrador_registro_huella ON public.usuario_factores_mfa;

DROP FUNCTION IF EXISTS public.administrador_registro_huella();
DROP FUNCTION IF EXISTS public.otorgar_admin_con_huella(bigint, bigint);
DROP FUNCTION IF EXISTS public.aplicar_dispositivo_confiable(bigint, text, text);
DROP FUNCTION IF EXISTS public.recordar_dispositivo_mfa(bigint, bigint, text, text);
DROP FUNCTION IF EXISTS public.olvidar_dispositivos_mfa(bigint, bigint, text);
DROP FUNCTION IF EXISTS public.emitir_desafio_mfa(bigint, bigint, text, text, text, text);
DROP FUNCTION IF EXISTS public.finalizar_desafio_mfa(bigint, bigint, text, text, text, bytea, bytea, bigint, bigint, text);
DROP FUNCTION IF EXISTS public.iniciar_app_mfa(bigint, bigint, text, bytea, text);
DROP FUNCTION IF EXISTS public.leer_app_pendiente(bigint, bigint, text);
DROP FUNCTION IF EXISTS public.confirmar_app_mfa(bigint, bigint, text, bytea, bigint, text);
DROP FUNCTION IF EXISTS public.verificar_codigo_mfa(bigint, bigint, text, bigint, bigint, text, text);
DROP FUNCTION IF EXISTS public.generar_codigos_respaldo(bigint, bigint, text, text[]);
DROP FUNCTION IF EXISTS public.estado_metodos_mfa(bigint, bigint, text);
DROP FUNCTION IF EXISTS public.mfa_rotar_sesion(bigint, bigint, text, bigint, text);
DROP FUNCTION IF EXISTS public.mfa_puede_registro_inicial(bigint, text, text);

ALTER TABLE public.usuario_sesiones
    DROP CONSTRAINT IF EXISTS usuario_sesiones_mfa_factor_fk,
    DROP CONSTRAINT IF EXISTS usuario_sesiones_mfa_fecha_check,
    DROP CONSTRAINT IF EXISTS usuario_sesiones_mfa_par_check,
    DROP COLUMN IF EXISTS mfa_factor_id,
    DROP COLUMN IF EXISTS mfa_verificado_en;

DROP TABLE IF EXISTS public.usuario_codigos_respaldo;
DROP TABLE IF EXISTS public.usuario_app_pendiente;
DROP TABLE IF EXISTS public.usuario_dispositivos_confiables;
DROP TABLE IF EXISTS public.usuario_desafios_mfa;
DROP TABLE IF EXISTS public.usuario_factores_mfa;

COMMIT;
