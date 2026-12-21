-- "No volver a pedir en este dispositivo" (como Google o los
-- bancos): tras confirmar con la huella o llave, el administrador
-- puede marcar su celular como confiable por 30 dias. En ese
-- dispositivo, entrar con Google ya deja la sesion verificada.
--
-- Deja de valer si: vence (30 dias), se revoca el factor, se
-- cierran todas las sesiones (cambia session_version) o el
-- usuario se desactiva. El navegador solo guarda un token
-- aleatorio; aqui se guarda su hash.

BEGIN;

CREATE TABLE public.usuario_dispositivos_confiables (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL
        REFERENCES public.usuarios (id) ON DELETE CASCADE,
    factor_id bigint NOT NULL,
    token_hash text NOT NULL UNIQUE
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    session_version bigint NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    ultimo_uso_en timestamptz,
    revocado_en timestamptz,
    CHECK (expira_en > creado_en),
    FOREIGN KEY (usuario_id, factor_id)
        REFERENCES public.usuario_factores_mfa (usuario_id, id)
        ON DELETE CASCADE
);

CREATE INDEX usuario_dispositivos_confiables_usuario_idx
    ON public.usuario_dispositivos_confiables (usuario_id)
    WHERE revocado_en IS NULL;

REVOKE ALL ON public.usuario_dispositivos_confiables
    FROM PUBLIC, inmo_comercial, inmo_autenticacion;

-- Recordar el dispositivo: solo con una sesion que acaba de
-- confirmar la huella (ultimos 15 minutos). Maximo 5 por usuario.
CREATE FUNCTION public.recordar_dispositivo_mfa(
    p_usuario bigint,
    p_version bigint,
    p_sesion_hash text,
    p_token_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_factor bigint;
BEGIN
    IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$'
       OR NOT public.usuario_sesion_vigente(p_usuario, p_version, p_sesion_hash, true) THEN
        RETURN false;
    END IF;

    SELECT mfa_factor_id INTO v_factor
    FROM public.usuario_sesiones
    WHERE jti_hash = p_sesion_hash AND usuario_id = p_usuario;

    IF v_factor IS NULL THEN
        RETURN false;
    END IF;

    INSERT INTO public.usuario_dispositivos_confiables (
        usuario_id, factor_id, token_hash, session_version, expira_en
    ) VALUES (
        p_usuario, v_factor, p_token_hash, p_version, now() + interval '30 days'
    );

    UPDATE public.usuario_dispositivos_confiables
    SET revocado_en = now()
    WHERE id IN (
        SELECT id FROM public.usuario_dispositivos_confiables
        WHERE usuario_id = p_usuario AND revocado_en IS NULL
        ORDER BY creado_en DESC
        OFFSET 5
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, evento, resultado
    ) VALUES (p_usuario, p_usuario, 'mfa.dispositivo_recordado', 'exitoso');

    RETURN true;
END
$func$;

-- Al entrar: si el navegador trae un dispositivo confiable valido
-- de este usuario, la sesion nueva queda verificada.
CREATE FUNCTION public.aplicar_dispositivo_confiable(
    p_usuario bigint,
    p_sesion_hash text,
    p_token_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_dispositivo bigint;
    v_factor bigint;
BEGIN
    IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
        RETURN false;
    END IF;

    SELECT d.id, d.factor_id INTO v_dispositivo, v_factor
    FROM public.usuario_dispositivos_confiables d
    JOIN public.usuarios u ON u.id = d.usuario_id
    JOIN public.usuario_factores_mfa f
      ON f.id = d.factor_id AND f.usuario_id = d.usuario_id
    WHERE d.usuario_id = p_usuario
      AND d.token_hash = p_token_hash
      AND d.revocado_en IS NULL
      AND d.expira_en > now()
      AND d.session_version = u.session_version
      AND u.estado = 'activo'
      AND f.verificado_en IS NOT NULL
      AND f.revocado_en IS NULL;

    IF v_dispositivo IS NULL THEN
        RETURN false;
    END IF;

    UPDATE public.usuario_sesiones
    SET mfa_factor_id = v_factor,
        mfa_verificado_en = now()
    WHERE jti_hash = p_sesion_hash
      AND usuario_id = p_usuario
      AND revocado_en IS NULL
      AND mfa_verificado_en IS NULL;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    UPDATE public.usuario_dispositivos_confiables
    SET ultimo_uso_en = now()
    WHERE id = v_dispositivo;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, evento, resultado
    ) VALUES (p_usuario, p_usuario, 'mfa.dispositivo_confiable', 'exitoso');

    RETURN true;
END
$func$;

REVOKE ALL ON FUNCTION public.recordar_dispositivo_mfa(bigint, bigint, text, text)
    FROM PUBLIC, inmo_comercial;
REVOKE ALL ON FUNCTION public.aplicar_dispositivo_confiable(bigint, text, text)
    FROM PUBLIC, inmo_comercial;
GRANT EXECUTE ON FUNCTION public.recordar_dispositivo_mfa(bigint, bigint, text, text)
    TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.aplicar_dispositivo_confiable(bigint, text, text)
    TO inmo_autenticacion;

COMMIT;
