-- Ingreso con correo y contraseña.
--
-- 1. El administrador le da acceso a una persona de su sistema
--    (asesor, administrador, cliente o inversionista) con su correo
--    y una contraseña provisoria, y se la envía por WhatsApp.
--    Si la persona aún no tiene cuenta, se crea; si ya tiene, se le
--    cambia la contraseña (sirve también cuando la olvidó).
-- 2. Esa contraseña provisoria se cambia al entrar por primera vez
--    (debe_cambiar_clave).
-- Solo funciona con correos que ya están en una ficha del sistema
-- (equipo, contactos o inversionistas) y pide que el administrador
-- haya confirmado su huella en esa sesión.

BEGIN;

ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS debe_cambiar_clave boolean NOT NULL DEFAULT false;

GRANT SELECT (debe_cambiar_clave), UPDATE (debe_cambiar_clave)
    ON public.usuarios TO inmo_autenticacion;

-- Devuelve: ok | sin_confirmar | clave_invalida | sin_ficha |
--           cuenta_inactiva | es_usted
CREATE OR REPLACE FUNCTION public.dar_acceso_con_clave(
    p_actor bigint, p_version bigint, p_sesion_hash text,
    p_nombre text, p_email text, p_password_hash text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_email text := lower(btrim(p_email));
    v_nombre text := btrim(p_nombre);
    v_usuario bigint;
    v_estado text;
BEGIN
    IF NOT public.administrador_confirmado(p_actor, p_version, p_sesion_hash) THEN
        RETURN 'sin_confirmar';
    END IF;

    IF p_password_hash IS NULL
       OR p_password_hash !~ '^\$2[aby]\$(0[4-9]|1[0-4])\$[./A-Za-z0-9]{53}$' THEN
        RETURN 'clave_invalida';
    END IF;

    -- Solo personas que ya están en el sistema con ese correo.
    IF NOT (
        EXISTS (SELECT 1 FROM public.agentes WHERE lower(btrim(email)) = v_email AND estado = 'activo')
        OR EXISTS (SELECT 1 FROM public.administradores WHERE email = v_email AND estado = 'activo')
        OR EXISTS (SELECT 1 FROM public.clientes WHERE lower(btrim(email)) = v_email AND estado = 'activo')
        OR EXISTS (SELECT 1 FROM public.inversionistas WHERE lower(btrim(email)) = v_email AND estado = 'activo')
    ) THEN
        RETURN 'sin_ficha';
    END IF;

    SELECT id, estado INTO v_usuario, v_estado
    FROM public.usuarios WHERE email = v_email
    FOR UPDATE;

    IF v_usuario = p_actor THEN
        RETURN 'es_usted';
    END IF;

    IF v_usuario IS NOT NULL AND v_estado IN ('inactivo', 'bloqueado') THEN
        RETURN 'cuenta_inactiva';
    END IF;

    IF v_usuario IS NULL THEN
        IF char_length(v_nombre) NOT BETWEEN 2 AND 160 THEN
            RETURN 'sin_ficha';
        END IF;

        INSERT INTO public.usuarios (
            nombre_completo, email, email_verificado_en, estado,
            password_hash, debe_cambiar_clave
        ) VALUES (
            v_nombre, v_email, now(), 'activo', p_password_hash, true
        )
        RETURNING id INTO v_usuario;

        INSERT INTO public.usuario_roles (usuario_id, rol_id)
        SELECT v_usuario, r.id FROM public.roles r
        WHERE r.codigo = 'usuario' AND r.activo
        ON CONFLICT DO NOTHING;
    ELSE
        -- Nueva contraseña: se cierran sus sesiones abiertas y se
        -- anulan los enlaces de recuperación pendientes.
        UPDATE public.usuarios
        SET password_hash = p_password_hash,
            debe_cambiar_clave = true,
            email_verificado_en = COALESCE(email_verificado_en, now()),
            estado = 'activo',
            session_version = session_version + 1,
            actualizado_en = now()
        WHERE id = v_usuario;

        UPDATE public.usuario_tokens
        SET revocado_en = now()
        WHERE usuario_id = v_usuario
          AND utilizado_en IS NULL
          AND revocado_en IS NULL;
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_actor, v_usuario, 'usuario', v_usuario::text, 'clave.asignada_por_admin', 'exitoso'
    );

    RETURN 'ok';
END
$func$;

REVOKE ALL ON FUNCTION public.dar_acceso_con_clave(bigint, bigint, text, text, text, text)
    FROM PUBLIC, inmo_comercial;
GRANT EXECUTE ON FUNCTION public.dar_acceso_con_clave(bigint, bigint, text, text, text, text)
    TO inmo_autenticacion;

COMMIT;
