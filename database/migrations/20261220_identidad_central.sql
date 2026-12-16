-- Identidad centralizada de SistemaInmo.
-- Migracion aditiva: conserva los accesos existentes.

CREATE TABLE public.usuarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_completo text NOT NULL,
    email text NOT NULL UNIQUE,
    email_verificado_en timestamptz,
    password_hash text,
    avatar_url text,
    estado text NOT NULL DEFAULT 'pendiente',
    session_version bigint NOT NULL DEFAULT 1,
    ultimo_acceso_en timestamptz,
    creado_en timestamptz NOT NULL DEFAULT now(),
    actualizado_en timestamptz NOT NULL DEFAULT now(),

    CHECK (char_length(btrim(nombre_completo)) BETWEEN 2 AND 160),
    CHECK (email = lower(btrim(email))),
    CHECK (char_length(email) BETWEEN 3 AND 254),
    CHECK (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
    CHECK (estado IN ('pendiente', 'activo', 'inactivo', 'bloqueado')),
    CHECK (session_version >= 1)
);

CREATE TABLE public.usuario_identidades (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,
    proveedor text NOT NULL,
    proveedor_sub text NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    ultimo_acceso_en timestamptz,

    UNIQUE (proveedor, proveedor_sub),
    UNIQUE (usuario_id, proveedor),
    CHECK (proveedor IN ('google')),
    CHECK (char_length(btrim(proveedor_sub)) BETWEEN 1 AND 255)
);

CREATE TABLE public.roles (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL,
    descripcion text,
    activo boolean NOT NULL DEFAULT true,
    creado_en timestamptz NOT NULL DEFAULT now(),

    CHECK (codigo ~ '^[a-z][a-z0-9_]{1,49}$')
);

CREATE TABLE public.permisos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    descripcion text NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),

    CHECK (codigo ~ '^[a-z][a-z0-9_.]{1,99}$')
);

CREATE TABLE public.usuario_roles (
    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,
    rol_id bigint NOT NULL
        REFERENCES public.roles(id) ON DELETE RESTRICT,
    asignado_por bigint
        REFERENCES public.usuarios(id) ON DELETE SET NULL,
    asignado_en timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (usuario_id, rol_id)
);

CREATE INDEX usuario_roles_rol_idx
ON public.usuario_roles (rol_id);

CREATE TABLE public.rol_permisos (
    rol_id bigint NOT NULL
        REFERENCES public.roles(id) ON DELETE CASCADE,
    permiso_id bigint NOT NULL
        REFERENCES public.permisos(id) ON DELETE CASCADE,

    PRIMARY KEY (rol_id, permiso_id)
);

CREATE INDEX rol_permisos_permiso_idx
ON public.rol_permisos (permiso_id);

CREATE TABLE public.usuario_sesiones (
    jti_hash text PRIMARY KEY,
    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,
    session_version bigint NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    revocado_en timestamptz,

    CHECK (jti_hash ~ '^[0-9a-f]{64}$'),
    CHECK (session_version >= 1),
    CHECK (expira_en > creado_en),
    CHECK (revocado_en IS NULL OR revocado_en >= creado_en)
);

CREATE INDEX usuario_sesiones_activas_idx
ON public.usuario_sesiones (usuario_id, expira_en)
WHERE revocado_en IS NULL;

CREATE INDEX usuario_sesiones_expiracion_idx
ON public.usuario_sesiones (expira_en);

CREATE TABLE public.usuario_tokens (
    token_hash text PRIMARY KEY,
    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,
    tipo text NOT NULL,
    email_destino text NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    utilizado_en timestamptz,
    revocado_en timestamptz,

    CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CHECK (tipo IN ('verificar_email', 'recuperar_password')),
    CHECK (email_destino = lower(btrim(email_destino))),
    CHECK (expira_en > creado_en),
    CHECK (utilizado_en IS NULL OR utilizado_en >= creado_en),
    CHECK (revocado_en IS NULL OR revocado_en >= creado_en)
);

CREATE INDEX usuario_tokens_usuario_idx
ON public.usuario_tokens (usuario_id, tipo);

CREATE INDEX usuario_tokens_expiracion_idx
ON public.usuario_tokens (expira_en);

CREATE TABLE public.usuario_login_intentos (
    clave_hash text PRIMARY KEY,
    intentos integer NOT NULL DEFAULT 0,
    ventana_inicio timestamptz NOT NULL DEFAULT now(),
    bloqueado_hasta timestamptz,
    actualizado_en timestamptz NOT NULL DEFAULT now(),

    CHECK (clave_hash ~ '^[0-9a-f]{64}$'),
    CHECK (intentos >= 0)
);

CREATE INDEX usuario_login_intentos_limpieza_idx
ON public.usuario_login_intentos (actualizado_en);

-- Vinculaciones comerciales opcionales.
-- No se asignan identidades automaticamente.

ALTER TABLE public.clientes
ADD COLUMN usuario_id bigint
REFERENCES public.usuarios(id) ON DELETE RESTRICT;

ALTER TABLE public.agentes
ADD COLUMN usuario_id bigint
REFERENCES public.usuarios(id) ON DELETE RESTRICT;

ALTER TABLE public.inversionistas
ADD COLUMN usuario_id bigint
REFERENCES public.usuarios(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX clientes_usuario_uq
ON public.clientes (usuario_id)
WHERE usuario_id IS NOT NULL;

CREATE UNIQUE INDEX agentes_usuario_uq
ON public.agentes (usuario_id)
WHERE usuario_id IS NOT NULL;

CREATE UNIQUE INDEX inversionistas_usuario_uq
ON public.inversionistas (usuario_id)
WHERE usuario_id IS NOT NULL;

-- Catalogo inicial de roles.
-- No concede privilegios a ninguna cuenta.

INSERT INTO public.roles (codigo, nombre, descripcion)
VALUES
    ('usuario', 'Usuario', 'Usuario general del marketplace'),
    ('cliente', 'Cliente', 'Acceso a informacion comercial propia'),
    ('inversionista', 'Inversionista', 'Acceso a inversiones propias'),
    ('agente', 'Agente', 'Gestion comercial autorizada'),
    ('admin', 'Administrador', 'Administracion autorizada del sistema');
