CREATE TABLE IF NOT EXISTS public.portal_sesiones (
  jti_hash text PRIMARY KEY,
  rol text NOT NULL,
  persona_id bigint NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  expira_en timestamptz NOT NULL,
  revocado_en timestamptz,
  CONSTRAINT portal_sesiones_hash_valido CHECK (jti_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT portal_sesiones_rol_valido CHECK (rol IN ('cliente','inversionista'))
);

CREATE INDEX IF NOT EXISTS portal_sesiones_activas_idx
  ON public.portal_sesiones (rol, persona_id, expira_en)
  WHERE revocado_en IS NULL;

CREATE TABLE IF NOT EXISTS public.portal_login_intentos (
  clave_hash text PRIMARY KEY,
  intentos integer NOT NULL DEFAULT 0,
  ventana_inicio timestamptz NOT NULL DEFAULT now(),
  bloqueado_hasta timestamptz,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT portal_login_intentos_hash_valido CHECK (clave_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS portal_login_intentos_limpieza_idx
  ON public.portal_login_intentos (actualizado_en);
