BEGIN;

-- Estado persistente de transicion de perfiles comerciales.
ALTER TABLE public.clientes
    ADD COLUMN acceso_central_desde timestamptz,
    ADD CONSTRAINT clientes_acceso_central_check
    CHECK (
        usuario_id IS NULL
        OR acceso_central_desde IS NOT NULL
    );

ALTER TABLE public.agentes
    ADD COLUMN acceso_central_desde timestamptz,
    ADD CONSTRAINT agentes_acceso_central_check
    CHECK (
        usuario_id IS NULL
        OR acceso_central_desde IS NOT NULL
    );

ALTER TABLE public.inversionistas
    ADD COLUMN acceso_central_desde timestamptz,
    ADD CONSTRAINT inversionistas_acceso_central_check
    CHECK (
        usuario_id IS NULL
        OR acceso_central_desde IS NOT NULL
    );



-- Infraestructura de seguridad empresarial.
-- No habilita accesos ni crea administradores.
-- No migra todavia los recursos comerciales.

-- 1. Catalogo unico de roles con alcance explicito.

ALTER TABLE public.roles
    ADD COLUMN alcance text NOT NULL DEFAULT 'global',
    ADD CONSTRAINT roles_alcance_check
        CHECK (alcance IN ('global', 'empresa')),
    ADD CONSTRAINT roles_id_alcance_uq
        UNIQUE (id, alcance);

ALTER TABLE public.usuario_roles
    ADD COLUMN alcance text
        GENERATED ALWAYS AS ('global'::text) STORED;

ALTER TABLE public.usuario_roles
    ADD CONSTRAINT usuario_roles_alcance_fk
        FOREIGN KEY (rol_id, alcance)
        REFERENCES public.roles(id, alcance)
        ON DELETE RESTRICT;

-- 2. Identidad empresarial.

CREATE TABLE public.empresas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    razon_social text NOT NULL
        CHECK (
            char_length(btrim(razon_social))
            BETWEEN 2 AND 200
        ),

    nombre_comercial text
        CHECK (
            nombre_comercial IS NULL OR
            char_length(btrim(nombre_comercial))
            BETWEEN 2 AND 200
        ),

    pais text NOT NULL DEFAULT 'BO'
        CHECK (pais ~ '^[A-Z]{2}$'),

    identificacion_fiscal text
        CHECK (
            identificacion_fiscal IS NULL OR
            identificacion_fiscal ~ '^[A-Z0-9]{3,40}$'
        ),

    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (
            estado IN (
                'pendiente',
                'activa',
                'suspendida',
                'inactiva'
            )
        ),

    verificada_en timestamptz,

    verificada_por bigint
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    creado_en timestamptz NOT NULL DEFAULT now(),

    actualizado_en timestamptz NOT NULL DEFAULT now(),

    CHECK (
        (verificada_en IS NULL) =
        (verificada_por IS NULL)
    ),

    CHECK (
        estado <> 'activa' OR
        (
            verificada_en IS NOT NULL
            AND identificacion_fiscal IS NOT NULL
        )
    ),

    UNIQUE (pais, identificacion_fiscal)
);

-- 3. Membresias empresariales.

CREATE TABLE public.empresa_miembros (
    empresa_id bigint NOT NULL
        REFERENCES public.empresas(id)
        ON DELETE RESTRICT,

    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (
            estado IN (
                'pendiente',
                'activo',
                'suspendido',
                'inactivo'
            )
        ),

    creado_en timestamptz NOT NULL DEFAULT now(),

    actualizado_en timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (empresa_id, usuario_id)
);

CREATE INDEX empresa_miembros_usuario_idx
    ON public.empresa_miembros(usuario_id, empresa_id);

-- 4. Roles empresariales.
-- Reutiliza roles y rol_permisos existentes.

CREATE TABLE public.empresa_miembro_roles (
    empresa_id bigint NOT NULL,

    usuario_id bigint NOT NULL,

    rol_id bigint NOT NULL,

    alcance text
        GENERATED ALWAYS AS ('empresa'::text) STORED,

    asignado_por bigint NOT NULL
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    asignado_en timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (empresa_id, usuario_id, rol_id),

    FOREIGN KEY (empresa_id, usuario_id)
        REFERENCES public.empresa_miembros(
            empresa_id, usuario_id
        )
        ON DELETE RESTRICT,

    FOREIGN KEY (rol_id, alcance)
        REFERENCES public.roles(id, alcance)
        ON DELETE RESTRICT
);

CREATE INDEX empresa_miembro_roles_rol_idx
    ON public.empresa_miembro_roles(rol_id);

-- 5. Invitaciones unificadas.
-- Una invitacion tiene exactamente un destino.
-- No concede privilegios administrativos globales.

CREATE TABLE public.invitaciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    tipo text NOT NULL
        CHECK (
            tipo IN (
                'empresa',
                'cliente',
                'agente',
                'inversionista'
            )
        ),

    empresa_id bigint
        REFERENCES public.empresas(id)
        ON DELETE RESTRICT,

    cliente_id bigint
        REFERENCES public.clientes(id)
        ON DELETE RESTRICT,

    agente_id bigint
        REFERENCES public.agentes(id)
        ON DELETE RESTRICT,

    inversionista_id bigint
        REFERENCES public.inversionistas(id)
        ON DELETE RESTRICT,

    email_destino text NOT NULL
        CHECK (
            email_destino = lower(btrim(email_destino))
            AND char_length(email_destino)
                BETWEEN 3 AND 254
            AND email_destino ~
                '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
        ),

    rol_id bigint,

    alcance text
        GENERATED ALWAYS AS (
            CASE
                WHEN tipo = 'empresa'
                THEN 'empresa'::text
                ELSE NULL::text
            END
        ) STORED,

    token_hash text NOT NULL UNIQUE
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),

    emitida_por bigint NOT NULL
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    aceptada_por bigint
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    creado_en timestamptz NOT NULL DEFAULT now(),

    expira_en timestamptz NOT NULL,

    utilizada_en timestamptz,

    revocada_en timestamptz,

    FOREIGN KEY (rol_id, alcance)
        REFERENCES public.roles(id, alcance)
        ON DELETE RESTRICT,

    CHECK (
        num_nonnulls(
            empresa_id,
            cliente_id,
            agente_id,
            inversionista_id
        ) = 1
    ),

    CHECK (
        (tipo = 'empresa') =
        (empresa_id IS NOT NULL)
    ),

    CHECK (
        (tipo = 'cliente') =
        (cliente_id IS NOT NULL)
    ),

    CHECK (
        (tipo = 'agente') =
        (agente_id IS NOT NULL)
    ),

    CHECK (
        (tipo = 'inversionista') =
        (inversionista_id IS NOT NULL)
    ),

    CHECK (
        (tipo = 'empresa') =
        (rol_id IS NOT NULL)
    ),

    CHECK (expira_en > creado_en),

    CHECK (
        expira_en <= creado_en + interval '7 days'
    ),

    CHECK (
        (utilizada_en IS NULL) =
        (aceptada_por IS NULL)
    ),

    CHECK (
        utilizada_en IS NULL OR
        (
            utilizada_en >= creado_en
            AND utilizada_en < expira_en
        )
    ),

    CHECK (
        revocada_en IS NULL OR
        revocada_en >= creado_en
    ),

    CHECK (
        utilizada_en IS NULL OR
        revocada_en IS NULL
    )
);

CREATE UNIQUE INDEX invitaciones_empresa_pendiente_uq
    ON public.invitaciones(
        empresa_id, email_destino, rol_id
    )
    WHERE tipo = 'empresa'
      AND utilizada_en IS NULL
      AND revocada_en IS NULL;

CREATE UNIQUE INDEX invitaciones_cliente_pendiente_uq
    ON public.invitaciones(cliente_id)
    WHERE tipo = 'cliente'
      AND utilizada_en IS NULL
      AND revocada_en IS NULL;

CREATE UNIQUE INDEX invitaciones_agente_pendiente_uq
    ON public.invitaciones(agente_id)
    WHERE tipo = 'agente'
      AND utilizada_en IS NULL
      AND revocada_en IS NULL;

CREATE UNIQUE INDEX invitaciones_inversor_pendiente_uq
    ON public.invitaciones(inversionista_id)
    WHERE tipo = 'inversionista'
      AND utilizada_en IS NULL
      AND revocada_en IS NULL;

CREATE INDEX invitaciones_expiracion_idx
    ON public.invitaciones(expira_en)
    WHERE utilizada_en IS NULL
      AND revocada_en IS NULL;

-- 6. Factores MFA WebAuthn.
-- No almacena claves privadas.

CREATE TABLE public.usuario_factores_mfa (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    credencial_id bytea NOT NULL UNIQUE
        CHECK (
            octet_length(credencial_id)
            BETWEEN 1 AND 1024
        ),

    clave_publica bytea NOT NULL
        CHECK (
            octet_length(clave_publica)
            BETWEEN 1 AND 4096
        ),

    contador bigint NOT NULL DEFAULT 0
        CHECK (
            contador BETWEEN 0 AND 4294967295
        ),

    creado_en timestamptz NOT NULL DEFAULT now(),

    verificado_en timestamptz,

    ultimo_uso_en timestamptz,

    revocado_en timestamptz,

    CHECK (
        verificado_en IS NULL OR
        verificado_en >= creado_en
    ),

    CHECK (
        ultimo_uso_en IS NULL OR
        (
            verificado_en IS NOT NULL
            AND ultimo_uso_en >= verificado_en
        )
    ),

    CHECK (
        revocado_en IS NULL OR
        revocado_en >= creado_en
    )
);

CREATE INDEX usuario_factores_mfa_activos_idx
    ON public.usuario_factores_mfa(usuario_id)
    WHERE revocado_en IS NULL
      AND verificado_en IS NOT NULL;

-- Desafios WebAuthn temporales.
-- El servidor debe validar origen, RP ID,
-- firma, presencia y verificacion del usuario.

CREATE TABLE public.usuario_desafios_mfa (
    registro_inicial boolean NOT NULL DEFAULT false,

    CHECK (
        NOT registro_inicial
        OR operacion = 'registrar_factor'
    ),

    desafio_hash text PRIMARY KEY
        CHECK (desafio_hash ~ '^[0-9a-f]{64}$'),

    sesion_hash text NOT NULL
        REFERENCES public.usuario_sesiones(jti_hash)
        ON DELETE CASCADE,

    operacion text NOT NULL
        CHECK (
            operacion IN (
                'registrar_factor',
                'verificar_factor'
            )
        ),

    creado_en timestamptz NOT NULL DEFAULT now(),

    expira_en timestamptz NOT NULL,

    utilizado_en timestamptz,

    revocado_en timestamptz,

    CHECK (
        expira_en > creado_en
        AND expira_en <=
            creado_en + interval '5 minutes'
    ),

    CHECK (
        utilizado_en IS NULL OR
        (
            utilizado_en >= creado_en
            AND utilizado_en < expira_en
        )
    ),

    CHECK (
        revocado_en IS NULL OR
        revocado_en >= creado_en
    ),

    CHECK (
        utilizado_en IS NULL OR
        revocado_en IS NULL
    )
);

CREATE UNIQUE INDEX usuario_desafios_mfa_pendiente_uq
    ON public.usuario_desafios_mfa(
        sesion_hash, operacion
    )
    WHERE utilizado_en IS NULL
      AND revocado_en IS NULL;

CREATE INDEX usuario_desafios_mfa_expiracion_idx
    ON public.usuario_desafios_mfa(expira_en);

-- 7. Codigos de recuperacion MFA.
-- Independientes de recuperar_password.

CREATE TABLE public.usuario_codigos_recuperacion (
    codigo_hash text PRIMARY KEY
        CHECK (codigo_hash ~ '^[0-9a-f]{64}$'),

    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    creado_en timestamptz NOT NULL DEFAULT now(),

    utilizado_en timestamptz,

    revocado_en timestamptz,

    CHECK (
        utilizado_en IS NULL OR
        utilizado_en >= creado_en
    ),

    CHECK (
        revocado_en IS NULL OR
        revocado_en >= creado_en
    ),

    CHECK (
        utilizado_en IS NULL OR
        revocado_en IS NULL
    )
);

CREATE INDEX usuario_codigos_recuperacion_activos_idx
    ON public.usuario_codigos_recuperacion(usuario_id)
    WHERE utilizado_en IS NULL
      AND revocado_en IS NULL;

-- 8. Reutilizacion de sesiones centrales.
-- Una sesion normal no acredita MFA.

ALTER TABLE public.usuario_factores_mfa
    ADD CONSTRAINT usuario_factores_mfa_propietario_uq
        UNIQUE (usuario_id,id);

ALTER TABLE public.usuario_sesiones
    ADD COLUMN mfa_factor_id bigint,
    ADD CONSTRAINT usuario_sesiones_mfa_factor_fk
        FOREIGN KEY (usuario_id,mfa_factor_id)
        REFERENCES public.usuario_factores_mfa(usuario_id,id)
        ON DELETE RESTRICT,
    ADD COLUMN mfa_verificado_en timestamptz,
    ADD CONSTRAINT usuario_sesiones_mfa_par_check
        CHECK (
            (mfa_factor_id IS NULL) =
            (mfa_verificado_en IS NULL)
        ),
    ADD CONSTRAINT usuario_sesiones_mfa_fecha_check
        CHECK (
            mfa_verificado_en IS NULL OR
            (
                mfa_verificado_en >= creado_en
                AND mfa_verificado_en < expira_en
            )
        );

-- 9. Auditoria de seguridad.
-- No almacenar passwords, tokens ni secretos.

CREATE TABLE public.auditoria_seguridad (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    actor_usuario_id bigint
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    usuario_objetivo_id bigint
        REFERENCES public.usuarios(id)
        ON DELETE RESTRICT,

    empresa_id bigint
        REFERENCES public.empresas(id)
        ON DELETE RESTRICT,

    recurso_tipo text
        CHECK (
            recurso_tipo IS NULL OR
            recurso_tipo ~ '^[a-z][a-z0-9_]{1,49}$'
        ),

    recurso_id text
        CHECK (
            recurso_id IS NULL OR
            char_length(recurso_id) BETWEEN 1 AND 100
        ),

    CHECK (
        (recurso_tipo IS NULL) =
        (recurso_id IS NULL)
    ),

    evento text NOT NULL
        CHECK (
            evento ~ '^[a-z][a-z0-9_.]{1,99}$'
        ),

    resultado text NOT NULL
        CHECK (
            resultado IN (
                'exitoso',
                'rechazado',
                'error'
            )
        ),

    creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX auditoria_seguridad_actor_idx
    ON public.auditoria_seguridad(
        actor_usuario_id, creado_en DESC
    );

CREATE INDEX auditoria_seguridad_empresa_idx
    ON public.auditoria_seguridad(
        empresa_id, creado_en DESC
    );


-- Proteccion ordinaria contra alteracion del historial.
-- No sustituye la separacion de privilegios de BD.

CREATE FUNCTION public.proteger_auditoria_seguridad()
RETURNS trigger
LANGUAGE plpgsql
AS $func$
BEGIN
    RAISE EXCEPTION
        'El historial de seguridad es de solo insercion';
    RETURN NULL;
END;
$func$;

CREATE TRIGGER auditoria_seguridad_inmutable
BEFORE UPDATE OR DELETE OR TRUNCATE
ON public.auditoria_seguridad
FOR EACH STATEMENT
EXECUTE FUNCTION public.proteger_auditoria_seguridad();



-- Catalogo inicial de permisos.
-- No se asignan roles a usuarios reales.

INSERT INTO public.roles (
    codigo, nombre, descripcion, alcance
)
VALUES
(
    'empresa_admin',
    'Administrador empresarial',
    'Gestion administrativa dentro de una empresa',
    'empresa'
),
(
    'empresa_operador',
    'Operador empresarial',
    'Operaciones empresariales autorizadas',
    'empresa'
),
(
    'empresa_lector',
    'Lector empresarial',
    'Consulta empresarial autorizada',
    'empresa'
);

INSERT INTO public.permisos (
    codigo, descripcion
)
VALUES
(
    'plataforma.empresas.verificar',
    'Verificar empresas'
),
(
    'plataforma.seguridad.administrar',
    'Administrar seguridad de plataforma'
),
(
    'plataforma.perfiles.vincular',
    'Autorizar vinculaciones comerciales'
),
(
    'empresa.consultar',
    'Consultar informacion empresarial autorizada'
),
(
    'empresa.miembros.administrar',
    'Administrar miembros dentro de la empresa'
),
(
    'empresa.invitaciones.administrar',
    'Gestionar invitaciones empresariales'
),
(
    'empresa.operaciones.gestionar',
    'Gestionar operaciones empresariales autorizadas'
);

INSERT INTO public.rol_permisos (
    rol_id, permiso_id
)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permisos p
WHERE
    (
        r.codigo = 'admin'
        AND p.codigo IN (
            'plataforma.empresas.verificar',
            'plataforma.seguridad.administrar',
            'plataforma.perfiles.vincular'
        )
    )
    OR
    (
        r.codigo = 'empresa_admin'
        AND p.codigo IN (
            'empresa.consultar',
            'empresa.miembros.administrar',
            'empresa.invitaciones.administrar',
            'empresa.operaciones.gestionar'
        )
    )
    OR
    (
        r.codigo = 'empresa_operador'
        AND p.codigo IN (
            'empresa.consultar',
            'empresa.operaciones.gestionar'
        )
    )
    OR
    (
        r.codigo = 'empresa_lector'
        AND p.codigo = 'empresa.consultar'
    );



-- Autorizacion compartida.
-- No concede roles ni modifica sesiones.
-- SECURITY INVOKER: utiliza los permisos del llamador.

CREATE FUNCTION public.usuario_permiso_vigente(
    p_usuario_id bigint,
    p_permiso text,
    p_empresa_id bigint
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
        WHERE u.id = p_usuario_id
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND (
            (
                p_empresa_id IS NULL
                AND p_permiso LIKE 'plataforma.%'
                AND EXISTS (
                    SELECT 1
                    FROM public.usuario_roles ur
                    JOIN public.roles r
                      ON r.id = ur.rol_id
                    JOIN public.rol_permisos rp
                      ON rp.rol_id = r.id
                    JOIN public.permisos p
                      ON p.id = rp.permiso_id
                    WHERE ur.usuario_id = u.id
                      AND r.activo
                      AND r.alcance = 'global'
                      AND p.codigo = p_permiso
                )
            )
            OR
            (
                p_empresa_id IS NOT NULL
                AND p_permiso LIKE 'empresa.%'
                AND EXISTS (
                    SELECT 1
                    FROM public.empresa_miembros em
                    JOIN public.empresas e
                      ON e.id = em.empresa_id
                    JOIN public.empresa_miembro_roles er
                      ON er.empresa_id = em.empresa_id
                     AND er.usuario_id = em.usuario_id
                    JOIN public.roles r
                      ON r.id = er.rol_id
                    JOIN public.rol_permisos rp
                      ON rp.rol_id = r.id
                    JOIN public.permisos p
                      ON p.id = rp.permiso_id
                    WHERE em.usuario_id = u.id
                      AND em.empresa_id = p_empresa_id
                      AND em.estado = 'activo'
                      AND e.estado = 'activa'
                      AND r.activo
                      AND r.alcance = 'empresa'
                      AND p.codigo = p_permiso
                )
            )
          )
    );
$func$;


CREATE FUNCTION public.usuario_sesion_vigente(
    p_usuario_id bigint,
    p_version bigint,
    p_sesion_hash text,
    p_requiere_mfa boolean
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
        JOIN public.usuario_sesiones s
          ON s.usuario_id = u.id
        WHERE u.id = p_usuario_id
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND u.session_version = p_version
          AND s.session_version = u.session_version
          AND s.jti_hash = p_sesion_hash
          AND s.revocado_en IS NULL
          AND s.expira_en > statement_timestamp()
          AND (
            p_requiere_mfa IS FALSE
            OR (
                p_requiere_mfa IS TRUE
                AND s.mfa_verificado_en IS NOT NULL
                AND s.mfa_verificado_en <=
                    statement_timestamp()
                AND s.mfa_verificado_en >
                    statement_timestamp()
                    - interval '15 minutes'
                AND EXISTS (
                    SELECT 1
                    FROM public.usuario_factores_mfa f
                    WHERE f.usuario_id = u.id
                      AND f.id = s.mfa_factor_id
                      AND f.verificado_en IS NOT NULL
                      AND f.verificado_en <= s.mfa_verificado_en
                      AND f.revocado_en IS NULL
                )
            )
          )
    );
$func$;


CREATE FUNCTION public.usuario_autorizacion_vigente(
    p_usuario_id bigint,
    p_version bigint,
    p_sesion_hash text,
    p_permiso text,
    p_empresa_id bigint
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
    SELECT
        public.usuario_sesion_vigente(
            p_usuario_id,
            p_version,
            p_sesion_hash,
            true
        )
        AND
        public.usuario_permiso_vigente(
            p_usuario_id,
            p_permiso,
            p_empresa_id
        );
$func$;




-- Motor unico de invitaciones.
-- Las escrituras requieren aislamiento serializable.

CREATE FUNCTION public.invitacion_permiso(
    p_tipo text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
AS $func$
    SELECT CASE
        WHEN p_tipo = 'empresa'
        THEN 'empresa.invitaciones.administrar'
        WHEN p_tipo IN (
            'cliente','agente','inversionista'
        )
        THEN 'plataforma.perfiles.vincular'
        ELSE NULL
    END;
$func$;


CREATE FUNCTION public.invitacion_destino_disponible(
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
        WHEN 'empresa' THEN EXISTS (
            SELECT 1 FROM public.empresas
            WHERE id = p_destino
              AND estado = 'activa'
        )
        WHEN 'cliente' THEN EXISTS (
            SELECT 1 FROM public.clientes
            WHERE id = p_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
        )
        WHEN 'agente' THEN EXISTS (
            SELECT 1 FROM public.agentes
            WHERE id = p_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
        )
        WHEN 'inversionista' THEN EXISTS (
            SELECT 1 FROM public.inversionistas
            WHERE id = p_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
        )
        ELSE false
    END;
$func$;



CREATE FUNCTION public.invitacion_correo_coincide(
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
        WHEN 'empresa' THEN true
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

CREATE FUNCTION public.emitir_invitacion(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_tipo text,
    p_destino bigint,
    p_email text,
    p_rol text,
    p_hash text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_empresa bigint;
    v_rol bigint;
    v_id bigint;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_tipo IS NULL OR p_tipo NOT IN (
        'empresa','cliente','agente','inversionista'
    ) THEN
        RETURN NULL;
    END IF;

    v_empresa := CASE
        WHEN p_tipo = 'empresa'
        THEN p_destino ELSE NULL
    END;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor,p_version,p_sesion,
        public.invitacion_permiso(p_tipo),
        v_empresa
    ) THEN
        RETURN NULL;
    END IF;

    IF NOT public.invitacion_destino_disponible(
        p_tipo,p_destino
    ) OR NOT public.invitacion_correo_coincide(
        p_tipo,p_destino,p_email
    ) THEN
        RETURN NULL;
    END IF;

    IF p_tipo = 'empresa' THEN
        IF p_rol IS NULL OR p_rol NOT IN (
            'empresa_operador','empresa_lector'
        ) THEN
            RETURN NULL;
        END IF;

        SELECT id INTO v_rol
        FROM public.roles
        WHERE codigo = p_rol
          AND alcance = 'empresa'
          AND activo;

        IF v_rol IS NULL THEN
            RETURN NULL;
        END IF;
        -- No invitar miembros suspendidos o inactivos.
        -- No duplicar roles ya concedidos.
        IF EXISTS (
            SELECT 1
            FROM public.usuarios u
            JOIN public.empresa_miembros em
              ON em.usuario_id = u.id
            WHERE u.email = p_email
              AND em.empresa_id = p_destino
              AND (
                em.estado <> 'activo'
                OR EXISTS (
                    SELECT 1
                    FROM public.empresa_miembro_roles er
                    WHERE er.empresa_id = em.empresa_id
                      AND er.usuario_id = em.usuario_id
                      AND er.rol_id = v_rol
                )
              )
        ) THEN
            RETURN NULL;
        END IF;

    ELSIF p_rol IS NOT NULL THEN
        RETURN NULL;
    END IF;

    v_ahora := clock_timestamp();

    WITH vencidas AS (
    UPDATE public.invitaciones i
    SET revocada_en = v_ahora
    WHERE i.tipo = p_tipo
      AND i.utilizada_en IS NULL
      AND i.revocada_en IS NULL
      AND i.expira_en <= v_ahora
      AND (
        (p_tipo = 'empresa'
          AND i.empresa_id = p_destino
          AND i.email_destino = p_email
          AND i.rol_id = v_rol)
        OR
        (p_tipo = 'cliente'
          AND i.cliente_id = p_destino)
        OR
        (p_tipo = 'agente'
          AND i.agente_id = p_destino)
        OR
        (p_tipo = 'inversionista'
          AND i.inversionista_id = p_destino)
      )
    RETURNING i.id, i.empresa_id
    )
    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,empresa_id,
        recurso_tipo,recurso_id,evento,resultado
    )
    SELECT
        p_actor,empresa_id,
        'invitacion',id::text,
        'invitacion.expirada','exitoso'
    FROM vencidas;

    INSERT INTO public.invitaciones (
        tipo,empresa_id,cliente_id,agente_id,
        inversionista_id,email_destino,rol_id,
        token_hash,emitida_por,creado_en,expira_en
    )
    VALUES (
        p_tipo,
        CASE WHEN p_tipo = 'empresa'
            THEN p_destino END,
        CASE WHEN p_tipo = 'cliente'
            THEN p_destino END,
        CASE WHEN p_tipo = 'agente'
            THEN p_destino END,
        CASE WHEN p_tipo = 'inversionista'
            THEN p_destino END,
        p_email,v_rol,p_hash,p_actor,
        v_ahora,v_ahora + interval '24 hours'
    )
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,empresa_id,
        recurso_tipo,recurso_id,evento,resultado
    )
    VALUES (
        p_actor,v_empresa,
        'invitacion',v_id::text,
        'invitacion.emitida','exitoso'
    );

    RETURN v_id;
END;
$func$;



CREATE FUNCTION public.invalidar_acceso_usuario(
    p_usuario bigint,
    p_fecha timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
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

    UPDATE public.usuario_desafios_mfa d
    SET revocado_en = p_fecha
    FROM public.usuario_sesiones s
    WHERE d.sesion_hash = s.jti_hash
      AND s.usuario_id = p_usuario
      AND d.utilizado_en IS NULL
      AND d.revocado_en IS NULL;

    UPDATE public.usuario_tokens
    SET revocado_en = p_fecha
    WHERE usuario_id = p_usuario
      AND utilizado_en IS NULL
      AND revocado_en IS NULL;
END;
$func$;

CREATE FUNCTION public.aceptar_invitacion(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_hash text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_inv public.invitaciones%ROWTYPE;
    v_email text;
    v_destino bigint;
    v_rol bigint;
    v_estado text;
    v_filas integer;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,p_version,p_sesion,false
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

    IF NOT public.usuario_permiso_vigente(
        v_inv.emitida_por,
        public.invitacion_permiso(v_inv.tipo),
        v_inv.empresa_id
    ) THEN
        RETURN NULL;
    END IF;

    v_destino := COALESCE(
        v_inv.empresa_id,
        v_inv.cliente_id,
        v_inv.agente_id,
        v_inv.inversionista_id
    );

    IF NOT public.invitacion_destino_disponible(
        v_inv.tipo,v_destino
    ) OR NOT public.invitacion_correo_coincide(
        v_inv.tipo,v_destino,v_email
    ) THEN
        RETURN NULL;
    END IF;

    IF v_inv.tipo = 'empresa' THEN

        SELECT id INTO v_rol
        FROM public.roles
        WHERE id = v_inv.rol_id
          AND activo
          AND alcance = 'empresa'
          AND codigo IN (
              'empresa_operador','empresa_lector'
          );

        IF v_rol IS NULL THEN
            RETURN NULL;
        END IF;

        SELECT estado INTO v_estado
        FROM public.empresa_miembros
        WHERE empresa_id = v_inv.empresa_id
          AND usuario_id = p_usuario
        FOR UPDATE;

        IF FOUND AND v_estado <> 'activo' THEN
            RETURN NULL;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.empresa_miembro_roles
            WHERE empresa_id = v_inv.empresa_id
              AND usuario_id = p_usuario
              AND rol_id = v_rol
        ) THEN
            RETURN NULL;
        END IF;

        INSERT INTO public.empresa_miembros (
            empresa_id,usuario_id,estado
        )
        VALUES (
            v_inv.empresa_id,p_usuario,'activo'
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.empresa_miembro_roles (
            empresa_id,usuario_id,rol_id,asignado_por
        )
        VALUES (
            v_inv.empresa_id,p_usuario,
            v_rol,v_inv.emitida_por
        );

    ELSE

        SELECT id INTO v_rol
        FROM public.roles
        WHERE codigo = v_inv.tipo
          AND alcance = 'global'
          AND activo;

        IF v_rol IS NULL THEN
            RETURN NULL;
        END IF;

        IF v_inv.tipo = 'cliente' THEN
            UPDATE public.clientes
            SET usuario_id = p_usuario,
                acceso_central_desde = COALESCE(
                    acceso_central_desde,
                    clock_timestamp()
                )
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSIF v_inv.tipo = 'agente' THEN
            UPDATE public.agentes
            SET usuario_id = p_usuario,
                acceso_central_desde = COALESCE(
                    acceso_central_desde,
                    clock_timestamp()
                )
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSIF v_inv.tipo = 'inversionista' THEN
            UPDATE public.inversionistas
            SET usuario_id = p_usuario,
                acceso_central_desde = COALESCE(
                    acceso_central_desde,
                    clock_timestamp()
                )
            WHERE id = v_destino
              AND estado = 'activo'
              AND usuario_id IS NULL
              AND lower(btrim(email)) = v_email;

        ELSE
            RETURN NULL;
        END IF;

        GET DIAGNOSTICS v_filas = ROW_COUNT;

        IF v_filas <> 1 THEN
            RAISE EXCEPTION 'Vinculacion incompatible';
        END IF;

        INSERT INTO public.usuario_roles (
            usuario_id,rol_id,asignado_por
        )
        VALUES (
            p_usuario,v_rol,v_inv.emitida_por
        )
        ON CONFLICT DO NOTHING;

    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.invitaciones
    SET utilizada_en = v_ahora,
        aceptada_por = p_usuario
    WHERE id = v_inv.id
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
      AND expira_en > v_ahora;

    GET DIAGNOSTICS v_filas = ROW_COUNT;

    IF v_filas <> 1 THEN
        RAISE EXCEPTION 'Invitacion incompatible';
    END IF;

    -- Revocar accesos antiguos del perfil migrado.
    IF v_inv.tipo = 'agente' THEN

        UPDATE public.agentes
        SET session_version = session_version + 1
        WHERE id = v_destino;

        UPDATE public.agente_sesiones
        SET revocado_en = v_ahora
        WHERE agente_id = v_destino
          AND revocado_en IS NULL;

    END IF;

    -- Clientes e inversionistas:
    -- revocacion automatica mediante triggers de perfil.

    -- Invalidar sesiones centrales anteriores.
    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        empresa_id,recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_usuario,p_usuario,v_inv.empresa_id,
        'invitacion',v_inv.id::text,
        'invitacion.aceptada','exitoso'
    );

    RETURN v_inv.id;
END;
$func$;


CREATE FUNCTION public.revocar_invitacion(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_invitacion bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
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
        p_actor,p_version,p_sesion,
        public.invitacion_permiso(v_inv.tipo),
        v_inv.empresa_id
    ) THEN
        RETURN false;
    END IF;

    UPDATE public.invitaciones
    SET revocada_en = clock_timestamp()
    WHERE id = v_inv.id;

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,empresa_id,
        recurso_tipo,recurso_id,evento,resultado
    )
    VALUES (
        p_actor,v_inv.empresa_id,
        'invitacion',v_inv.id::text,
        'invitacion.revocada','exitoso'
    );

    RETURN true;
END;
$func$;




CREATE FUNCTION public.suspender_membresia(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_empresa bigint,
    p_usuario bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_actor = p_usuario THEN
        RETURN false;
    END IF;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor,p_version,p_sesion,
        'empresa.miembros.administrar',p_empresa
    ) THEN
        RETURN false;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    -- La administracion de otros administradores
    -- requiere un procedimiento separado.
    IF EXISTS (
        SELECT 1
        FROM public.empresa_miembro_roles er
        JOIN public.roles r ON r.id = er.rol_id
        WHERE er.empresa_id = p_empresa
          AND er.usuario_id = p_usuario
          AND r.codigo = 'empresa_admin'
    ) THEN
        RETURN false;
    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.empresa_miembros
    SET estado = 'suspendido',
        actualizado_en = v_ahora
    WHERE empresa_id = p_empresa
      AND usuario_id = p_usuario
      AND estado = 'activo';

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        empresa_id,recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_actor,p_usuario,p_empresa,
        'membresia',p_usuario::text,
        'membresia.suspendida','exitoso'
    );

    RETURN true;
END;
$func$;


CREATE FUNCTION public.desvincular_perfil_usuario(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_tipo text,
    p_perfil bigint,
    p_usuario bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_actor = p_usuario THEN
        RETURN false;
    END IF;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor,p_version,p_sesion,
        'plataforma.perfiles.vincular',NULL
    ) THEN
        RETURN false;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    CASE p_tipo
        WHEN 'cliente' THEN
            UPDATE public.clientes
            SET usuario_id = NULL
            WHERE id = p_perfil
              AND usuario_id = p_usuario;
        WHEN 'agente' THEN
            UPDATE public.agentes
            SET usuario_id = NULL
            WHERE id = p_perfil
              AND usuario_id = p_usuario;
        WHEN 'inversionista' THEN
            UPDATE public.inversionistas
            SET usuario_id = NULL
            WHERE id = p_perfil
              AND usuario_id = p_usuario;
        ELSE
            RETURN false;
    END CASE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    DELETE FROM public.usuario_roles ur
    USING public.roles r
    WHERE ur.usuario_id = p_usuario
      AND ur.rol_id = r.id
      AND r.codigo = p_tipo
      AND r.alcance = 'global';

    v_ahora := clock_timestamp();

    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_actor,p_usuario,
        p_tipo,p_perfil::text,
        'perfil.desvinculado','exitoso'
    );

    RETURN true;
END;
$func$;




CREATE FUNCTION public.retirar_rol_empresarial(
    p_actor bigint,
    p_version bigint,
    p_sesion text,
    p_empresa bigint,
    p_usuario bigint,
    p_rol text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    IF p_actor = p_usuario
       OR p_rol IS NULL
       OR p_rol NOT IN (
           'empresa_operador',
           'empresa_lector'
       ) THEN
        RETURN false;
    END IF;

    IF NOT public.usuario_autorizacion_vigente(
        p_actor,p_version,p_sesion,
        'empresa.miembros.administrar',p_empresa
    ) THEN
        RETURN false;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    DELETE FROM public.empresa_miembro_roles er
    USING public.roles r
    WHERE er.empresa_id = p_empresa
      AND er.usuario_id = p_usuario
      AND er.rol_id = r.id
      AND r.codigo = p_rol
      AND r.alcance = 'empresa';

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    v_ahora := clock_timestamp();

    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        empresa_id,recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_actor,p_usuario,p_empresa,
        'membresia',
        p_usuario::text || ':' || p_rol,
        'membresia.rol_retirado','exitoso'
    );

    RETURN true;
END;
$func$;


CREATE FUNCTION public.revocar_factor_mfa(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_factor bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,p_version,p_sesion,true
    ) THEN
        RETURN false;
    END IF;

    -- No permitir retirar el ultimo factor verificado.
    IF NOT EXISTS (
        SELECT 1
        FROM public.usuario_factores_mfa f
        WHERE f.usuario_id = p_usuario
          AND f.id <> p_factor
          AND f.verificado_en IS NOT NULL
          AND f.verificado_en <= statement_timestamp()
          AND f.revocado_en IS NULL
    ) THEN
        RETURN false;
    END IF;

    v_ahora := clock_timestamp();

    UPDATE public.usuario_factores_mfa
    SET revocado_en = v_ahora
    WHERE id = p_factor
      AND usuario_id = p_usuario
      AND revocado_en IS NULL;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    -- Conservar la evidencia del factor utilizado.
    -- La revocacion del factor y de las sesiones
    -- impide reutilizar la acreditacion anterior.

    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        actor_usuario_id,usuario_objetivo_id,
        recurso_tipo,recurso_id,
        evento,resultado
    )
    VALUES (
        p_usuario,p_usuario,
        'factor_mfa',p_factor::text,
        'mfa.factor_revocado','exitoso'
    );

    RETURN true;
END;
$func$;



CREATE FUNCTION public.emitir_desafio_mfa(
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
            IF p_password_verificado IS NULL
                OR NOT EXISTS (
                    SELECT 1
                    FROM public.usuarios
                    WHERE id = p_usuario
                      AND password_hash =
                          p_password_verificado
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


CREATE FUNCTION public.finalizar_desafio_mfa(
    p_usuario bigint,
    p_version bigint,
    p_sesion text,
    p_operacion text,
    p_desafio text,
    p_credencial bytea,
    p_clave_publica bytea,
    p_contador_anterior bigint,
    p_contador_nuevo bigint,
    p_nueva_sesion text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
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
$func$;


-- Procedimiento reservado al operador de base de datos.
-- No invocar desde rutas publicas ni desde la aplicacion.

CREATE FUNCTION public.asignar_primer_administrador(
    p_usuario bigint,
    p_version bigint,
    p_sesion text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_rol bigint;
    v_ahora timestamptz;
BEGIN
    IF current_setting('transaction_isolation')
        <> 'serializable' THEN
        RAISE EXCEPTION 'Aislamiento requerido';
    END IF;

    LOCK TABLE public.usuario_roles
        IN SHARE ROW EXCLUSIVE MODE;

    SELECT id INTO v_rol
    FROM public.roles
    WHERE codigo = 'admin'
      AND alcance = 'global'
      AND activo
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.usuario_roles ur
        JOIN public.roles r ON r.id = ur.rol_id
        WHERE r.codigo = 'admin'
    ) OR EXISTS (
        SELECT 1
        FROM public.auditoria_seguridad
        WHERE evento = 'plataforma.admin_inicial_asignado'
          AND resultado = 'exitoso'
    ) THEN
        RETURN false;
    END IF;

    PERFORM id
    FROM public.usuarios
    WHERE id = p_usuario
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF NOT public.usuario_sesion_vigente(
        p_usuario,p_version,p_sesion,true
    ) THEN
        RETURN false;
    END IF;

    PERFORM jti_hash
    FROM public.usuario_sesiones
    WHERE jti_hash = p_sesion
      AND usuario_id = p_usuario
      AND session_version = p_version
      AND revocado_en IS NULL
      AND expira_en > clock_timestamp()
      AND mfa_verificado_en >
          clock_timestamp() - interval '5 minutes'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    v_ahora := clock_timestamp();

    INSERT INTO public.usuario_roles (
        usuario_id,
        rol_id,
        asignado_por
    )
    VALUES (
        p_usuario,
        v_rol,
        NULL
    );

    PERFORM public.invalidar_acceso_usuario(
        p_usuario,v_ahora
    );

    INSERT INTO public.auditoria_seguridad (
        usuario_objetivo_id,
        recurso_tipo,
        recurso_id,
        evento,
        resultado
    )
    VALUES (
        p_usuario,
        'usuario',
        p_usuario::text,
        'plataforma.admin_inicial_asignado',
        'exitoso'
    );

    RETURN true;
END;
$func$;

REVOKE ALL ON FUNCTION
    public.asignar_primer_administrador(
        bigint,bigint,text
    )
FROM PUBLIC;



-- Proteccion de asignaciones directas de roles.
-- El propietario conserva las operaciones administrativas.
-- Los privilegios del rol de aplicacion se conceden
-- separadamente durante el aprovisionamiento.

ALTER TABLE public.usuario_roles
    ENABLE ROW LEVEL SECURITY;

CREATE POLICY usuario_roles_lectura
ON public.usuario_roles
FOR SELECT
TO PUBLIC
USING (true);

CREATE POLICY usuario_roles_registro_basico
ON public.usuario_roles
FOR INSERT
TO PUBLIC
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.roles r
        WHERE r.id = rol_id
          AND r.codigo = 'usuario'
          AND r.activo = true
          AND r.alcance = 'global'
    )
);


REVOKE ALL ON FUNCTION public.proteger_auditoria_seguridad() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.usuario_permiso_vigente(bigint,text,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.usuario_sesion_vigente(bigint,bigint,text,boolean) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.usuario_autorizacion_vigente(bigint,bigint,text,text,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.invitacion_permiso(text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.invitacion_destino_disponible(text,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.invitacion_correo_coincide(text,bigint,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.emitir_invitacion(bigint,bigint,text,text,bigint,text,text,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.invalidar_acceso_usuario(bigint,timestamptz) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.aceptar_invitacion(bigint,bigint,text,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.revocar_invitacion(bigint,bigint,text,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.suspender_membresia(bigint,bigint,text,bigint,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.desvincular_perfil_usuario(bigint,bigint,text,text,bigint,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.retirar_rol_empresarial(bigint,bigint,text,bigint,bigint,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.revocar_factor_mfa(bigint,bigint,text,bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.emitir_desafio_mfa(bigint,bigint,text,text,text,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.finalizar_desafio_mfa(bigint,bigint,text,text,text,bytea,bytea,bigint,bigint,text) FROM PUBLIC;


-- Compatibilidad con identidades Google heredadas.
-- Conserva la columna y los valores existentes.
ALTER TABLE public.agentes
    ADD COLUMN IF NOT EXISTS google_sub text;

CREATE UNIQUE INDEX IF NOT EXISTS agentes_google_sub_uq
    ON public.agentes (google_sub)
    WHERE google_sub IS NOT NULL;



-- Revocacion compartida durante la emision de sesiones.
-- No concede privilegios adicionales.
CREATE FUNCTION public.revocar_sesiones_comerciales_anteriores(
    p_usuario text,
    p_agente text,
    p_cliente text,
    p_inversionista text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
BEGIN
    UPDATE public.usuario_sesiones
    SET revocado_en = now()
    WHERE jti_hash = p_usuario
      AND revocado_en IS NULL;

    UPDATE public.agente_sesiones
    SET revocado_en = now()
    WHERE jti_hash = p_agente
      AND revocado_en IS NULL;

    UPDATE public.portal_sesiones
    SET revocado_en = now()
    WHERE (
        (rol = 'cliente' AND jti_hash = p_cliente)
        OR
        (rol = 'inversionista'
         AND jti_hash = p_inversionista)
    )
    AND revocado_en IS NULL;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION
public.revocar_sesiones_comerciales_anteriores(
    text,text,text,text
) FROM PUBLIC;

-- Separacion de responsabilidades de autenticacion.
-- Roles de grupo sin credenciales ni acceso directo.

DO $roles$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname='inmo_comercial'
  ) THEN
    CREATE ROLE inmo_comercial
      NOLOGIN NOSUPERUSER NOCREATEDB
      NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname='inmo_autenticacion'
  ) THEN
    CREATE ROLE inmo_autenticacion
      NOLOGIN NOSUPERUSER NOCREATEDB
      NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname IN (
      'inmo_comercial','inmo_autenticacion'
    )
    AND (
      rolcanlogin OR rolsuper OR rolcreatedb
      OR rolcreaterole OR rolbypassrls
      OR rolreplication OR rolinherit
    )
  ) THEN
    RAISE EXCEPTION
      'Roles de aplicacion incompatibles';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_auth_members m
    JOIN pg_roles r ON r.oid=m.member
    WHERE r.rolname IN (
      'inmo_comercial','inmo_autenticacion'
    )
  ) THEN
    RAISE EXCEPTION
      'Roles de aplicacion con membresias previas';
  END IF;
END
$roles$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public
TO inmo_comercial,inmo_autenticacion;

GRANT SELECT ON
  public.roles,
  public.usuario_roles,
  public.usuarios,
  public.usuario_identidades,
  public.usuario_sesiones,
  public.usuario_tokens,
  public.usuario_factores_mfa,
  public.usuario_desafios_mfa,
  public.usuario_codigos_recuperacion,
  public.agentes,
  public.clientes,
  public.inversionistas,
  public.agente_sesiones,
  public.portal_sesiones,
  public.admin_sesiones
TO inmo_autenticacion;

GRANT INSERT (
  nombre_completo,email,
  email_verificado_en,password_hash,estado
) ON public.usuarios
TO inmo_autenticacion;

GRANT UPDATE (
  nombre_completo,password_hash,
  email_verificado_en,estado,
  session_version,actualizado_en
) ON public.usuarios
TO inmo_autenticacion;

GRANT INSERT,UPDATE
ON public.usuario_identidades
TO inmo_autenticacion;

GRANT INSERT,UPDATE,DELETE ON
  public.usuario_sesiones,
  public.usuario_tokens,
  public.agente_sesiones,
  public.portal_sesiones,
  public.admin_sesiones
TO inmo_autenticacion;

GRANT INSERT,UPDATE ON
  public.usuario_factores_mfa,
  public.usuario_desafios_mfa,
  public.usuario_codigos_recuperacion
TO inmo_autenticacion;

GRANT INSERT (usuario_id,rol_id)
ON public.usuario_roles
TO inmo_autenticacion;

GRANT INSERT
ON public.agentes
TO inmo_autenticacion;

GRANT UPDATE
ON public.agentes
TO inmo_autenticacion;

GRANT UPDATE (
  usuario_id,acceso_central_desde
) ON public.clientes,public.inversionistas
TO inmo_autenticacion;

GRANT SELECT,INSERT,UPDATE,DELETE ON
  public.admin_login_intentos,
  public.agente_login_intentos,
  public.portal_login_intentos,
  public.usuario_login_intentos
TO inmo_autenticacion;

GRANT EXECUTE ON FUNCTION
  public.revocar_sesiones_comerciales_anteriores(
    text,text,text,text
  )
TO inmo_autenticacion;

GRANT EXECUTE ON FUNCTION
  public.usuario_sesion_vigente(
    bigint,bigint,text,boolean
  ),
  public.usuario_permiso_vigente(
    bigint,text,bigint
  ),
  public.usuario_autorizacion_vigente(
    bigint,bigint,text,text,bigint
  ),
  public.emitir_desafio_mfa(
    bigint,bigint,text,text,text,text
  ),
  public.finalizar_desafio_mfa(
    bigint,bigint,text,text,text,
    bytea,bytea,bigint,bigint,text
  )
TO inmo_autenticacion;

-- No conceder bootstrap administrativo.
REVOKE ALL ON FUNCTION
  public.asignar_primer_administrador(
    bigint,bigint,text
  )
FROM PUBLIC,inmo_comercial,inmo_autenticacion;

GRANT SELECT ("id", "nombre_completo", "email", "telefono", "estado", "creado_en", "actualizado_en")
ON public.agentes
TO inmo_comercial;

GRANT UPDATE ("nombre_completo", "email", "telefono", "actualizado_en")
ON public.agentes
TO inmo_comercial;

GRANT SELECT ("id", "nombre_completo", "telefono", "telefono_secundario", "email", "tipo_documento", "numero_documento", "roles", "departamento", "ciudad", "zona", "direccion", "notas", "estado", "creado_en", "actualizado_en")
ON public.clientes
TO inmo_comercial;

GRANT UPDATE ("nombre_completo", "telefono", "telefono_secundario", "email", "tipo_documento", "numero_documento", "roles", "departamento", "ciudad", "zona", "direccion", "notas", "actualizado_en")
ON public.clientes
TO inmo_comercial;

GRANT SELECT ("id", "nombre", "documento", "telefono", "email", "notas", "estado", "creado_en", "actualizado_en")
ON public.inversionistas
TO inmo_comercial;

GRANT UPDATE ("nombre", "documento", "telefono", "email", "notas", "actualizado_en")
ON public.inversionistas
TO inmo_comercial;

GRANT USAGE ON SEQUENCE public.agentes_id_seq
TO inmo_autenticacion;

GRANT USAGE ON SEQUENCE public.usuario_factores_mfa_id_seq
TO inmo_autenticacion;

GRANT USAGE ON SEQUENCE public.usuario_identidades_id_seq
TO inmo_autenticacion;

GRANT USAGE ON SEQUENCE public.usuarios_id_seq
TO inmo_autenticacion;

-- Dependencias de autorizacion y auditoria MFA.

GRANT SELECT ON
  public.permisos,
  public.rol_permisos,
  public.empresas,
  public.empresa_miembros,
  public.empresa_miembro_roles
TO inmo_autenticacion;

GRANT INSERT ON public.auditoria_seguridad
TO inmo_autenticacion;

GRANT EXECUTE ON FUNCTION
  public.invalidar_acceso_usuario(
    bigint,timestamptz
  ),
  public.revocar_factor_mfa(
    bigint,bigint,text,bigint
  )
TO inmo_autenticacion;

GRANT USAGE ON SEQUENCE public.auditoria_seguridad_id_seq TO inmo_autenticacion;


-- Permisos comerciales de perfiles F.4.
-- No incluyen credenciales ni vinculaciones de identidad.

GRANT INSERT (
  nombre_completo,telefono,telefono_secundario,
  email,tipo_documento,numero_documento,
  roles,departamento,ciudad,zona,
  direccion,notas,estado
) ON public.clientes
TO inmo_comercial;

GRANT INSERT (
  nombre,documento,telefono,email,notas,estado
) ON public.inversionistas
TO inmo_comercial;

GRANT UPDATE (estado)
ON public.clientes,public.inversionistas
TO inmo_comercial;

-- Secuencias asociadas exclusivamente a los perfiles.

DO $secuencias_perfiles$
DECLARE
  tabla text;
  secuencia text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'public.clientes',
    'public.inversionistas'
  ]
  LOOP
    secuencia := pg_catalog.pg_get_serial_sequence(
      tabla, 'id'
    );

    IF secuencia IS NOT NULL THEN
      EXECUTE format(
        'GRANT USAGE ON SEQUENCE %s TO inmo_comercial',
        secuencia
      );
    END IF;
  END LOOP;
END
$secuencias_perfiles$;


-- F.4.F: revocacion automatica de sesiones de portal.
-- Una funcion compartida para ambos perfiles comerciales.

CREATE FUNCTION public.revocar_portal_por_cambio_perfil()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_rol text;
    v_anterior jsonb;
    v_nuevo jsonb;
    v_documento text;
BEGIN
    IF TG_TABLE_SCHEMA <> 'public' OR TG_OP <> 'UPDATE' THEN
        RAISE EXCEPTION 'Contexto de revocacion invalido';
    END IF;

    CASE TG_TABLE_NAME
        WHEN 'clientes' THEN
            v_rol := 'cliente';
            v_documento := 'numero_documento';
        WHEN 'inversionistas' THEN
            v_rol := 'inversionista';
            v_documento := 'documento';
        ELSE
            RAISE EXCEPTION 'Perfil no permitido';
    END CASE;

    v_anterior := to_jsonb(OLD);
    v_nuevo := to_jsonb(NEW);

    IF
        (v_anterior ->> v_documento)
            IS DISTINCT FROM (v_nuevo ->> v_documento)
        OR OLD.telefono IS DISTINCT FROM NEW.telefono
        OR OLD.email IS DISTINCT FROM NEW.email
        OR OLD.estado IS DISTINCT FROM NEW.estado
        OR OLD.usuario_id IS DISTINCT FROM NEW.usuario_id
        OR OLD.acceso_central_desde
            IS DISTINCT FROM NEW.acceso_central_desde
    THEN
        UPDATE public.portal_sesiones
        SET revocado_en = clock_timestamp()
        WHERE rol = v_rol
          AND persona_id = OLD.id
          AND revocado_en IS NULL;
    END IF;

    RETURN NEW;
END;
$func$;

REVOKE ALL ON FUNCTION
    public.revocar_portal_por_cambio_perfil()
FROM PUBLIC,inmo_comercial,inmo_autenticacion;

CREATE TRIGGER clientes_revocar_portal
AFTER UPDATE OF
    numero_documento,telefono,email,estado,
    usuario_id,acceso_central_desde
ON public.clientes
FOR EACH ROW
EXECUTE FUNCTION
    public.revocar_portal_por_cambio_perfil();

CREATE TRIGGER inversionistas_revocar_portal
AFTER UPDATE OF
    documento,telefono,email,estado,
    usuario_id,acceso_central_desde
ON public.inversionistas
FOR EACH ROW
EXECUTE FUNCTION
    public.revocar_portal_por_cambio_perfil();


-- F.4.H: permisos comerciales consolidados

GRANT SELECT ON
    public.admin_api_limites,
    public.agente_api_limites,
    public.agente_clientes,
    public.agente_propiedades,
    public.asistente_ia_limite_diario,
    public.asistente_ia_limites_ip,
    public.cliente_intereses,
    public.cliente_propiedades,
    public.contrato_documentos,
    public.contrato_eventos,
    public.contratos,
    public.cuotas,
    public.gemini_api_limites,
    public.inversion_movimientos,
    public.inversiones,
    public.lead_actividades,
    public.lead_captacion_limites,
    public.leads,
    public.marketing_campana_canales,
    public.marketing_campanas,
    public.marketing_contenidos,
    public.marketing_gastos,
    public.marketing_metricas_diarias,
    public.movimientos_reserva,
    public.notificaciones,
    public.pago_comprobantes,
    public.pagos,
    public.propiedad_archivos,
    public.propiedad_imagenes,
    public.propiedad_operaciones,
    public.propiedad_vistas_limites,
    public.propiedades,
    public.proveedores,
    public.proyecto_etapas,
    public.proyecto_gastos,
    public.proyectos,
    public.reservas,
    public.ventas
TO inmo_comercial;

GRANT INSERT ON
    public.admin_api_limites,
    public.agente_api_limites,
    public.agente_clientes,
    public.agente_propiedades,
    public.asistente_ia_limite_diario,
    public.asistente_ia_limites_ip,
    public.contrato_documentos,
    public.contrato_eventos,
    public.contratos,
    public.cuotas,
    public.gemini_api_limites,
    public.inversiones,
    public.lead_actividades,
    public.lead_asignaciones_historial,
    public.lead_captacion_limites,
    public.leads,
    public.marketing_campana_canales,
    public.marketing_campanas,
    public.marketing_contenidos,
    public.marketing_gastos,
    public.marketing_metricas_diarias,
    public.movimientos_reserva,
    public.notificaciones,
    public.pago_comprobantes,
    public.pagos,
    public.propiedad_imagenes,
    public.propiedad_operaciones,
    public.propiedad_vistas_limites,
    public.propiedades,
    public.proveedores,
    public.proyecto_etapas,
    public.proyecto_gastos,
    public.proyectos,
    public.reservas,
    public.ventas
TO inmo_comercial;

GRANT UPDATE ON
    public.admin_api_limites,
    public.agente_api_limites,
    public.asistente_ia_limite_diario,
    public.asistente_ia_limites_ip,
    public.contratos,
    public.gemini_api_limites,
    public.lead_actividades,
    public.lead_captacion_limites,
    public.leads,
    public.marketing_campanas,
    public.marketing_contenidos,
    public.notificaciones,
    public.pagos,
    public.propiedad_imagenes,
    public.propiedad_operaciones,
    public.propiedad_vistas_limites,
    public.propiedades,
    public.proveedores,
    public.proyecto_etapas,
    public.proyectos,
    public.reservas,
    public.ventas
TO inmo_comercial;

GRANT DELETE ON
    public.agente_clientes,
    public.agente_propiedades,
    public.propiedad_imagenes,
    public.propiedad_operaciones,
    public.propiedades,
    public.proyecto_etapas,
    public.proyecto_gastos
TO inmo_comercial;


-- Secuencias de las tablas con permiso de insercion.

DO $secuencias_comerciales$
DECLARE
    tabla text;
    secuencia text;
BEGIN
    FOR tabla IN
        SELECT unnest(ARRAY[
        'admin_api_limites',
        'agente_api_limites',
        'agente_clientes',
        'agente_propiedades',
        'asistente_ia_limite_diario',
        'asistente_ia_limites_ip',
        'contrato_documentos',
        'contrato_eventos',
        'contratos',
        'cuotas',
        'gemini_api_limites',
        'inversiones',
        'lead_actividades',
        'lead_asignaciones_historial',
        'lead_captacion_limites',
        'leads',
        'marketing_campana_canales',
        'marketing_campanas',
        'marketing_contenidos',
        'marketing_gastos',
        'marketing_metricas_diarias',
        'movimientos_reserva',
        'notificaciones',
        'pago_comprobantes',
        'pagos',
        'propiedad_imagenes',
        'propiedad_operaciones',
        'propiedad_vistas_limites',
        'propiedades',
        'proveedores',
        'proyecto_etapas',
        'proyecto_gastos',
        'proyectos',
        'reservas',
        'ventas'
        ])
    LOOP
        FOR secuencia IN
            SELECT pg_catalog.pg_get_serial_sequence(
                format('public.%I', tabla),
                a.attname
            )
            FROM pg_catalog.pg_attribute a
            WHERE a.attrelid =
                to_regclass(format('public.%I', tabla))
              AND a.attnum > 0
              AND NOT a.attisdropped
        LOOP
            IF secuencia IS NOT NULL THEN
                EXECUTE format(
                    'GRANT USAGE ON SEQUENCE %s TO inmo_comercial',
                    secuencia
                );
            END IF;
        END LOOP;
    END LOOP;
END
$secuencias_comerciales$;

-- Compatibilidad con propiedad_vistas existente en Neon.

DO $vistas_propiedades$
DECLARE
    secuencia text;
BEGIN
    IF to_regclass('public.propiedad_vistas') IS NOT NULL THEN
        GRANT SELECT,INSERT
        ON public.propiedad_vistas
        TO inmo_comercial;

        secuencia := pg_get_serial_sequence(
            'public.propiedad_vistas', 'id'
        );

        IF secuencia IS NOT NULL THEN
            EXECUTE format(
                'GRANT USAGE ON SEQUENCE %s TO inmo_comercial',
                secuencia
            );
        END IF;
    END IF;
END
$vistas_propiedades$;


-- F.5.B: cierre empresarial.
-- Funciones reservadas hasta integrar rutas autorizadas.

REVOKE ALL ON FUNCTION
    public.emitir_invitacion(
        bigint,bigint,text,text,bigint,text,text,text
    ),
    public.aceptar_invitacion(
        bigint,bigint,text,text
    ),
    public.revocar_invitacion(
        bigint,bigint,text,bigint
    ),
    public.suspender_membresia(
        bigint,bigint,text,bigint,bigint
    ),
    public.desvincular_perfil_usuario(
        bigint,bigint,text,text,bigint,bigint
    ),
    public.retirar_rol_empresarial(
        bigint,bigint,text,bigint,bigint,text
    )
FROM PUBLIC,inmo_comercial,inmo_autenticacion;

-- MFA conserva sus funciones existentes.


-- F.7.B: permiso requerido por el bloqueo
-- de cuotas durante la validacion de pagos.

GRANT UPDATE (id)
ON public.cuotas
TO inmo_comercial;


-- F.7.D: cierre de permisos operativos.

GRANT SELECT
ON public.propiedad_archivos
TO inmo_comercial;

GRANT UPDATE (es_actual)
ON public.contrato_documentos
TO inmo_comercial;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.admin_sesiones
TO inmo_autenticacion;

COMMIT;
