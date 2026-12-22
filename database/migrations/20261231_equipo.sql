-- Equipo: administradores y solicitudes.
--
-- 1. Solicitudes (quiere ser asesor / quiere invertir) en su propia
--    tabla, separadas de los prospectos. La persona entra con
--    Google antes de enviarla: su correo llega verificado.
-- 2. Administradores: un administrador agrega a otro con su Gmail.
--    Al entrar con Google, recibe el rol y debe activar su huella
--    antes de abrir el panel. Desactivarlo le quita el rol y
--    cierra todas sus sesiones (tambien sus celulares de confianza).

BEGIN;

-- ── Solicitudes ──────────────────────────────────────────────
CREATE TABLE public.solicitudes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo text NOT NULL CHECK (tipo IN ('asesor', 'inversionista')),
    usuario_id bigint NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
    nombre text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 3 AND 150),
    telefono text NOT NULL CHECK (char_length(telefono) BETWEEN 7 AND 25),
    email text NOT NULL,
    detalle text CHECK (char_length(detalle) <= 1000),
    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
    creado_en timestamptz NOT NULL DEFAULT now(),
    resuelto_en timestamptz,
    resuelto_por bigint REFERENCES public.usuarios (id) ON DELETE SET NULL,
    CHECK ((estado = 'pendiente') = (resuelto_en IS NULL))
);

-- Una sola solicitud pendiente por persona y tipo.
CREATE UNIQUE INDEX solicitudes_pendiente_unica
    ON public.solicitudes (usuario_id, tipo)
    WHERE estado = 'pendiente';

GRANT SELECT, INSERT, UPDATE ON public.solicitudes TO inmo_comercial;
GRANT SELECT ON public.solicitudes TO inmo_autenticacion;

-- Las que habian quedado como prospectos (formulario anterior):
-- si la persona ya tiene cuenta con ese correo, pasan a
-- Solicitudes; todas se cierran como prospecto (no se borra nada).
INSERT INTO public.solicitudes (tipo, usuario_id, nombre, telefono, email, detalle, creado_en)
SELECT DISTINCT ON (u.id, l.origen_detalle)
       CASE l.origen_detalle WHEN 'postulacion' THEN 'asesor' ELSE 'inversionista' END,
       u.id, left(btrim(l.nombre_contacto), 150), btrim(l.telefono),
       lower(btrim(u.email)), left(l.mensaje, 1000), l.creado_en
FROM public.leads l
JOIN public.usuarios u
  ON lower(btrim(u.email)) = lower(btrim(l.email))
 AND u.estado = 'activo' AND u.email_verificado_en IS NOT NULL
WHERE l.origen_detalle IN ('postulacion', 'inversion')
  AND l.estado NOT IN ('ganado', 'perdido')
  AND char_length(btrim(l.nombre_contacto)) BETWEEN 3 AND 150
  AND char_length(btrim(l.telefono)) BETWEEN 7 AND 25
  AND NOT EXISTS (
      SELECT 1 FROM public.usuario_roles ur JOIN public.roles r ON r.id = ur.rol_id
      WHERE ur.usuario_id = u.id
        AND r.codigo = CASE l.origen_detalle WHEN 'postulacion' THEN 'agente' ELSE 'inversionista' END
  )
ORDER BY u.id, l.origen_detalle, l.creado_en DESC;

UPDATE public.leads
SET estado = 'perdido',
    motivo_perdida = CASE
        WHEN EXISTS (SELECT 1 FROM public.solicitudes s WHERE s.email = lower(btrim(leads.email)))
        THEN 'Solicitud: pasó a Equipo > Solicitudes'
        ELSE 'Solicitud sin cuenta de Google: pídele que postule de nuevo en la web'
    END,
    actualizado_en = now()
WHERE origen_detalle IN ('postulacion', 'inversion')
  AND estado NOT IN ('ganado', 'perdido');

-- ── Administradores ──────────────────────────────────────────
CREATE TABLE public.administradores (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 2 AND 150),
    email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email LIKE '%@%'),
    estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
    usuario_id bigint UNIQUE REFERENCES public.usuarios (id) ON DELETE SET NULL,
    creado_por bigint REFERENCES public.usuarios (id) ON DELETE SET NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    actualizado_en timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.administradores FROM PUBLIC, inmo_comercial;
GRANT SELECT ON public.administradores TO inmo_autenticacion;

-- Los administradores que ya existen pasan a la lista.
INSERT INTO public.administradores (nombre, email, usuario_id)
SELECT u.nombre_completo, lower(btrim(u.email)), u.id
FROM public.usuario_roles ur
JOIN public.roles r ON r.id = ur.rol_id AND r.codigo = 'admin'
JOIN public.usuarios u ON u.id = ur.usuario_id
ON CONFLICT (email) DO NOTHING;

-- Comprueba que quien actua es administrador con la huella
-- confirmada hace menos de 15 minutos (como "confirmar identidad"
-- de Google o GitHub antes de un cambio delicado).
CREATE FUNCTION public.administrador_confirmado(
    p_actor bigint, p_version bigint, p_sesion_hash text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
    SELECT public.usuario_autorizacion_vigente(
               p_actor, p_version, p_sesion_hash, 'plataforma.seguridad.administrar')
       AND public.usuario_sesion_vigente(p_actor, p_version, p_sesion_hash, true);
$func$;

-- El rol de administrador solo se da a una cuenta que ya tiene
-- su huella o llave registrada (regla de emitir_desafio_mfa: una
-- cuenta con rol admin no puede registrar su primera huella).
-- Si aun no la tiene, el rol llega solo al registrarla (trigger).
CREATE FUNCTION public.otorgar_admin_con_huella(p_usuario bigint, p_actor bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF p_usuario IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.usuario_factores_mfa
        WHERE usuario_id = p_usuario AND verificado_en IS NOT NULL AND revocado_en IS NULL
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

CREATE FUNCTION public.administrador_registro_huella()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF NEW.verificado_en IS NOT NULL AND NEW.revocado_en IS NULL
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

CREATE TRIGGER administrador_registro_huella
AFTER INSERT OR UPDATE OF verificado_en, revocado_en ON public.usuario_factores_mfa
FOR EACH ROW EXECUTE FUNCTION public.administrador_registro_huella();

-- Agregar (o reactivar) un administrador por su Gmail.
-- Devuelve: agregado | ya_existe | sin_confirmar
CREATE FUNCTION public.agregar_administrador(
    p_actor bigint, p_version bigint, p_sesion_hash text,
    p_nombre text, p_email text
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

    -- Si ya tiene cuenta, se une a la lista; el rol llega al
    -- momento si ya tiene huella, o cuando la registre.
    IF v_usuario IS NULL THEN
        SELECT id INTO v_usuario FROM public.usuarios
        WHERE lower(btrim(email)) = v_email AND estado = 'activo'
          AND email_verificado_en IS NOT NULL;

        IF v_usuario IS NOT NULL THEN
            UPDATE public.administradores SET usuario_id = v_usuario WHERE id = v_admin;
        END IF;
    END IF;

    PERFORM public.otorgar_admin_con_huella(v_usuario, p_actor);

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_actor, v_usuario, 'administrador', v_admin::text, 'administrador.agregado', 'exitoso'
    );

    RETURN 'agregado';
END
$func$;

-- Activar o desactivar un administrador.
-- Devuelve: ok | sin_confirmar | no_existe | es_usted | ultimo
CREATE FUNCTION public.cambiar_estado_administrador(
    p_actor bigint, p_version bigint, p_sesion_hash text,
    p_admin bigint, p_activo boolean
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
            PERFORM public.otorgar_admin_con_huella(v_usuario, p_actor);
        ELSE
            DELETE FROM public.usuario_roles ur
            USING public.roles r
            WHERE ur.usuario_id = v_usuario AND ur.rol_id = r.id AND r.codigo = 'admin';

            -- Cierra todas sus sesiones y olvida sus celulares.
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

-- Al entrar con Google: tambien se vincula la lista de
-- administradores (ademas de cliente, asesor e inversionista).
-- Sin huella aun, la app lo lleva a registrarla (paso 2).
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

    PERFORM public.otorgar_admin_con_huella(p_usuario, NULL);

    INSERT INTO public.auditoria_seguridad (
        usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_usuario, 'administrador', v_admin::text, 'perfil.vinculado_por_correo', 'exitoso'
    );

    RETURN 1;
END
$func$;

-- Aprobar una solicitud: crea (o reactiva) la ficha de asesor o
-- inversionista ya unida a su cuenta y le da el rol. La persona
-- solo vuelve a entrar. Devuelve: ok | sin_permiso | no_existe
CREATE FUNCTION public.aprobar_solicitud(
    p_actor bigint, p_version bigint, p_sesion_hash text, p_solicitud bigint
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    s public.solicitudes%ROWTYPE;
    v_ficha bigint;
    v_rol text;
BEGIN
    IF NOT public.usuario_autorizacion_vigente(
        p_actor, p_version, p_sesion_hash, 'plataforma.seguridad.administrar') THEN
        RETURN 'sin_permiso';
    END IF;

    SELECT * INTO s FROM public.solicitudes
    WHERE id = p_solicitud AND estado = 'pendiente'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN 'no_existe';
    END IF;

    IF s.tipo = 'asesor' THEN
        v_rol := 'agente';

        SELECT id INTO v_ficha FROM public.agentes
        WHERE usuario_id = s.usuario_id
           OR (usuario_id IS NULL AND lower(btrim(email)) = s.email)
        ORDER BY (usuario_id IS NOT NULL) DESC
        LIMIT 1;

        IF v_ficha IS NULL THEN
            INSERT INTO public.agentes (nombre_completo, email, telefono, estado, usuario_id)
            VALUES (s.nombre, s.email, s.telefono, 'activo', s.usuario_id)
            RETURNING id INTO v_ficha;
        ELSE
            UPDATE public.agentes
            SET estado = 'activo', usuario_id = s.usuario_id,
                telefono = COALESCE(telefono, s.telefono), actualizado_en = now()
            WHERE id = v_ficha;
        END IF;
    ELSE
        v_rol := 'inversionista';

        SELECT id INTO v_ficha FROM public.inversionistas
        WHERE usuario_id = s.usuario_id
           OR (usuario_id IS NULL AND lower(btrim(email)) = s.email)
        ORDER BY (usuario_id IS NOT NULL) DESC
        LIMIT 1;

        IF v_ficha IS NULL THEN
            INSERT INTO public.inversionistas (nombre, email, telefono, notas, estado, usuario_id)
            VALUES (s.nombre, s.email, s.telefono, s.detalle, 'activo', s.usuario_id)
            RETURNING id INTO v_ficha;
        ELSE
            UPDATE public.inversionistas
            SET estado = 'activo', usuario_id = s.usuario_id,
                telefono = COALESCE(telefono, s.telefono), actualizado_en = now()
            WHERE id = v_ficha;
        END IF;
    END IF;

    INSERT INTO public.usuario_roles (usuario_id, rol_id, asignado_por)
    SELECT s.usuario_id, r.id, p_actor FROM public.roles r WHERE r.codigo = v_rol AND r.activo
    ON CONFLICT DO NOTHING;

    UPDATE public.solicitudes
    SET estado = 'aprobada', resuelto_en = now(), resuelto_por = p_actor
    WHERE id = s.id;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id, usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
    ) VALUES (
        p_actor, s.usuario_id, v_rol, v_ficha::text, 'solicitud.aprobada', 'exitoso'
    );

    RETURN 'ok';
END
$func$;

REVOKE ALL ON FUNCTION public.otorgar_admin_con_huella(bigint, bigint) FROM PUBLIC, inmo_comercial, inmo_autenticacion;
REVOKE ALL ON FUNCTION public.administrador_registro_huella() FROM PUBLIC, inmo_comercial, inmo_autenticacion;
REVOKE ALL ON FUNCTION public.administrador_confirmado(bigint, bigint, text) FROM PUBLIC, inmo_comercial;
REVOKE ALL ON FUNCTION public.agregar_administrador(bigint, bigint, text, text, text) FROM PUBLIC, inmo_comercial;
REVOKE ALL ON FUNCTION public.cambiar_estado_administrador(bigint, bigint, text, bigint, boolean) FROM PUBLIC, inmo_comercial;
REVOKE ALL ON FUNCTION public.vincular_administrador_por_correo(bigint) FROM PUBLIC, inmo_comercial;
REVOKE ALL ON FUNCTION public.aprobar_solicitud(bigint, bigint, text, bigint) FROM PUBLIC, inmo_comercial;

GRANT EXECUTE ON FUNCTION public.administrador_confirmado(bigint, bigint, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.agregar_administrador(bigint, bigint, text, text, text) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.cambiar_estado_administrador(bigint, bigint, text, bigint, boolean) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.vincular_administrador_por_correo(bigint) TO inmo_autenticacion;
GRANT EXECUTE ON FUNCTION public.aprobar_solicitud(bigint, bigint, text, bigint) TO inmo_autenticacion;

COMMIT;
