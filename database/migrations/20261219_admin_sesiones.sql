CREATE TABLE public.admin_sesiones (
  jti_hash text PRIMARY KEY,
  creado_en timestamptz NOT NULL DEFAULT now(),
  expira_en timestamptz NOT NULL,
  revocado_en timestamptz,

  CONSTRAINT admin_sesiones_hash_valido
    CHECK (jti_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT admin_sesiones_expiracion_valida
    CHECK (expira_en > creado_en),

  CONSTRAINT admin_sesiones_revocacion_valida
    CHECK (
      revocado_en IS NULL
      OR revocado_en >= creado_en
    )
);

CREATE INDEX admin_sesiones_expiracion_idx
  ON public.admin_sesiones (expira_en);
