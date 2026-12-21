-- Fase 5: el acceso se activa con el correo de la ficha.
--
-- Como en Google Workspace: el equipo registra a la
-- persona con su Gmail (al vender, al registrar una
-- inversion o un asesor) y ella solo entra con Google.
-- Al iniciar sesion, la cuenta se vincula sola a las
-- fichas activas con ese mismo correo verificado.
--
-- Reemplaza a las invitaciones con enlace: se eliminan la
-- tabla invitaciones y sus funciones.

BEGIN;

CREATE FUNCTION public.vincular_perfiles_por_correo(
    p_usuario bigint
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_email text;
    v_id bigint;
    v_total integer := 0;
    v_tipo text;
BEGIN
    SELECT email INTO v_email
    FROM public.usuarios
    WHERE id = p_usuario
      AND estado = 'activo'
      AND email_verificado_en IS NOT NULL;

    IF v_email IS NULL THEN
        RETURN 0;
    END IF;

    FOREACH v_tipo IN ARRAY ARRAY['cliente', 'agente', 'inversionista']
    LOOP
        v_id := NULL;

        IF v_tipo = 'cliente' THEN
            UPDATE public.clientes SET usuario_id = p_usuario, actualizado_en = now()
            WHERE id = (
                SELECT min(id) FROM public.clientes
                WHERE usuario_id IS NULL AND estado = 'activo'
                  AND lower(btrim(email)) = v_email
            )
            AND NOT EXISTS (SELECT 1 FROM public.clientes WHERE usuario_id = p_usuario)
            RETURNING id INTO v_id;
        ELSIF v_tipo = 'agente' THEN
            UPDATE public.agentes SET usuario_id = p_usuario, actualizado_en = now()
            WHERE id = (
                SELECT min(id) FROM public.agentes
                WHERE usuario_id IS NULL AND estado = 'activo'
                  AND lower(btrim(email)) = v_email
            )
            AND NOT EXISTS (SELECT 1 FROM public.agentes WHERE usuario_id = p_usuario)
            RETURNING id INTO v_id;
        ELSE
            UPDATE public.inversionistas SET usuario_id = p_usuario, actualizado_en = now()
            WHERE id = (
                SELECT min(id) FROM public.inversionistas
                WHERE usuario_id IS NULL AND estado = 'activo'
                  AND lower(btrim(email)) = v_email
            )
            AND NOT EXISTS (SELECT 1 FROM public.inversionistas WHERE usuario_id = p_usuario)
            RETURNING id INTO v_id;
        END IF;

        IF v_id IS NOT NULL THEN
            INSERT INTO public.usuario_roles (usuario_id, rol_id)
            SELECT p_usuario, r.id FROM public.roles r
            WHERE r.codigo = v_tipo AND r.activo
            ON CONFLICT DO NOTHING;

            INSERT INTO public.auditoria_seguridad (
                usuario_objetivo_id, recurso_tipo, recurso_id, evento, resultado
            )
            VALUES (
                p_usuario, v_tipo, v_id::text,
                'perfil.vinculado_por_correo', 'exitoso'
            );

            v_total := v_total + 1;
        END IF;
    END LOOP;

    RETURN v_total;
END;
$func$;

REVOKE ALL ON FUNCTION public.vincular_perfiles_por_correo(bigint)
FROM PUBLIC, inmo_comercial;

GRANT EXECUTE ON FUNCTION public.vincular_perfiles_por_correo(bigint)
TO inmo_autenticacion;

-- Ultimo ingreso, para ver en Accesos quien ya entro.
UPDATE public.usuarios u
SET ultimo_acceso_en = s.ultimo
FROM (
    SELECT usuario_id, max(creado_en) AS ultimo
    FROM public.usuario_sesiones GROUP BY usuario_id
) s
WHERE s.usuario_id = u.id AND u.ultimo_acceso_en IS NULL;

GRANT UPDATE (ultimo_acceso_en) ON public.usuarios TO inmo_autenticacion;

-- Captacion: sin el caso "ficha existente".
CREATE OR REPLACE FUNCTION public.enviar_propiedad_propietario(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_agente bigint,
    p_titulo text,
    p_tipo text,
    p_operacion text,
    p_precio numeric,
    p_moneda text,
    p_departamento text,
    p_ciudad text,
    p_zona text,
    p_direccion text,
    p_dormitorios integer,
    p_banos integer,
    p_parqueos integer,
    p_sup_terreno numeric,
    p_sup_construida numeric,
    p_descripcion text,
    p_telefono text
)
RETURNS TABLE (propiedad_id bigint, lead_id bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_email text;
    v_nombre text;
    v_cliente bigint;
    v_estado text;
    v_rol bigint;
    v_propiedad bigint;
    v_lead bigint;
BEGIN
    IF NOT public.usuario_sesion_vigente(
        p_usuario, p_version, p_sesion, false
    ) THEN
        RETURN;
    END IF;

    SELECT email, nombre_completo INTO v_email, v_nombre
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    -- 1. La ficha de cliente del dueno (nunca duplicada).
    SELECT id, estado INTO v_cliente, v_estado
    FROM public.clientes
    WHERE usuario_id = p_usuario
    FOR UPDATE;

    -- (Las fichas con el mismo correo ya se vincularon al
    -- iniciar sesion: vincular_perfiles_por_correo.)

    IF v_cliente IS NULL THEN
        INSERT INTO public.clientes (
            nombre_completo, telefono, email,
            roles, estado, usuario_id
        )
        VALUES (
            v_nombre, p_telefono, v_email,
            ARRAY['propietario'], 'activo', p_usuario
        )
        RETURNING id, estado INTO v_cliente, v_estado;
    END IF;

    IF v_estado <> 'activo' THEN
        RETURN;
    END IF;

    UPDATE public.clientes
    SET roles = array_append(roles, 'propietario'),
        actualizado_en = now()
    WHERE id = v_cliente
      AND NOT ('propietario' = ANY (roles));

    -- Rol cliente para entrar a "Mi portal".
    SELECT id INTO v_rol FROM public.roles
    WHERE codigo = 'cliente' AND activo;

    INSERT INTO public.usuario_roles (usuario_id, rol_id)
    VALUES (p_usuario, v_rol)
    ON CONFLICT DO NOTHING;

    -- 2. La propiedad, en revision (el publico no la ve).
    INSERT INTO public.propiedades (
        titulo, tipo, descripcion, departamento, ciudad, zona,
        direccion_privada, tipo_operacion, precio, moneda,
        estado_publicacion, estado_comercial,
        dormitorios, banos, parqueos,
        superficie_terreno_m2, superficie_construida_m2
    )
    VALUES (
        p_titulo, p_tipo, p_descripcion, p_departamento, p_ciudad, p_zona,
        p_direccion, p_operacion, p_precio, p_moneda,
        'pendiente', 'disponible',
        p_dormitorios, p_banos, p_parqueos,
        p_sup_terreno, p_sup_construida
    )
    RETURNING id INTO v_propiedad;

    INSERT INTO public.propiedad_operaciones (
        propiedad_id, tipo_operacion, precio, moneda,
        es_principal, activa, condiciones
    )
    VALUES (
        v_propiedad, p_operacion, p_precio, p_moneda,
        true, true, '{}'::jsonb
    );

    -- La validacion diferida de operaciones se ejecuta
    -- aqui, con los permisos de esta funcion (si quedara
    -- para el final de la transaccion, correria con el
    -- usuario de la aplicacion).
    SET CONSTRAINTS public.propiedad_operaciones_integridad_tg IMMEDIATE;

    INSERT INTO public.cliente_propiedades (cliente_id, propiedad_id, relacion)
    VALUES (v_cliente, v_propiedad, 'propietario');

    -- 3. El agente que la atendera queda asignado.
    IF p_agente IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.agentes
        WHERE id = p_agente AND estado = 'activo'
    ) THEN
        INSERT INTO public.agente_propiedades (agente_id, propiedad_id)
        VALUES (p_agente, v_propiedad);
    ELSE
        p_agente := NULL;
    END IF;

    -- 4. Lead de captacion para el seguimiento del agente.
    INSERT INTO public.leads (
        cliente_id, propiedad_id, agente_id,
        nombre_contacto, telefono, email,
        origen, origen_detalle, estado, prioridad,
        tipo_operacion, tipo_inmueble,
        departamento, ciudad, zona, moneda,
        mensaje, creado_por_tipo
    )
    VALUES (
        v_cliente, v_propiedad, p_agente,
        left(v_nombre, 150), p_telefono, v_email,
        'web', 'captacion', 'nuevo', 'alta',
        p_operacion, p_tipo,
        p_departamento, p_ciudad, p_zona, p_moneda,
        'Quiere publicar su propiedad: ' || p_titulo ||
        '. Acepto ser contactado para verificarla y acordar condiciones ('
        || to_char(now() AT TIME ZONE 'America/La_Paz', 'DD/MM/YYYY HH24:MI')
        || ').',
        'sistema'
    )
    RETURNING id INTO v_lead;

    propiedad_id := v_propiedad;
    lead_id := v_lead;
    RETURN NEXT;
END;
$func$;

-- Fin de las invitaciones con enlace.
DROP FUNCTION public.emitir_invitacion(bigint,bigint,text,text,bigint,text,text);
DROP FUNCTION public.aceptar_invitacion(bigint,bigint,text,text);
DROP FUNCTION public.revocar_invitacion(bigint,bigint,text,bigint);
DROP FUNCTION public.invitacion_permiso(text);
DROP FUNCTION public.invitacion_destino_disponible(text,bigint);
DROP FUNCTION public.invitacion_correo_coincide(text,bigint,text);
DROP TABLE public.invitaciones;

DELETE FROM public.permisos WHERE codigo = 'plataforma.perfiles.vincular';

COMMIT;
