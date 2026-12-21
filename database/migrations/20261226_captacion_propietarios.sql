-- Captacion: un dueno envia su propiedad para que la
-- constructora la revise y la publique.
-- No crea tablas: usa clientes (rol propietario),
-- cliente_propiedades (relacion propietario),
-- propiedades (estado "pendiente") y leads.
-- Todo ocurre en un paso: o se guarda todo o nada.

BEGIN;

CREATE FUNCTION public.enviar_propiedad_propietario(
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

    -- Si el equipo ya tiene una ficha con ese correo, no se
    -- vincula sola: una ficha con datos de ventas o pagos
    -- solo se entrega por invitacion del administrador.
    IF v_cliente IS NULL AND EXISTS (
        SELECT 1 FROM public.clientes
        WHERE usuario_id IS NULL
          AND lower(btrim(email)) = v_email
    ) THEN
        RAISE EXCEPTION 'ficha_existente' USING ERRCODE = 'P0001';
    END IF;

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

REVOKE ALL ON FUNCTION public.enviar_propiedad_propietario(
    bigint, bigint, text, bigint, text, text, text, numeric, text,
    text, text, text, text, integer, integer, integer,
    numeric, numeric, text, text
) FROM PUBLIC, inmo_comercial;

GRANT EXECUTE ON FUNCTION public.enviar_propiedad_propietario(
    bigint, bigint, text, bigint, text, text, text, numeric, text,
    text, text, text, text, integer, integer, integer,
    numeric, numeric, text, text
) TO inmo_autenticacion;

COMMIT;
