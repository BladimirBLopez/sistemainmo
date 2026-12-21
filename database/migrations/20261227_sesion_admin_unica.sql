-- Una sola regla para "sesion de administrador":
-- sesion vigente + dispositivo de seguridad verificado al
-- entrar (en esta sesion) + permiso.
-- La usan el panel (middleware) y las invitaciones, que
-- ahora se pueden emitir automaticamente al registrar una
-- venta, una inversion o un asesor, sin volver a pedir la
-- huella cada 15 minutos. Una invitacion solo sirve a quien
-- entre con Google usando el correo de la ficha.

BEGIN;

CREATE OR REPLACE FUNCTION public.usuario_autorizacion_vigente(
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
            p_usuario_id, p_version, p_sesion_hash, false
        )
        AND EXISTS (
            SELECT 1
            FROM public.usuario_sesiones s
            JOIN public.usuario_factores_mfa f
              ON f.usuario_id = s.usuario_id
             AND f.id = s.mfa_factor_id
            WHERE s.jti_hash = p_sesion_hash
              AND s.usuario_id = p_usuario_id
              AND s.mfa_verificado_en IS NOT NULL
              AND f.verificado_en IS NOT NULL
              AND f.revocado_en IS NULL
        )
        AND public.usuario_permiso_vigente(
            p_usuario_id, p_permiso
        );
$func$;

COMMIT;
