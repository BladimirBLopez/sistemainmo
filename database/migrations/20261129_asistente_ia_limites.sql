CREATE TABLE IF NOT EXISTS public.asistente_ia_limites_ip (
  ip_hash TEXT PRIMARY KEY
    CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  mensajes INTEGER NOT NULL DEFAULT 0
    CHECK (mensajes >= 0),
  ventana_inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.asistente_ia_limite_diario (
  dia DATE PRIMARY KEY,
  llamadas INTEGER NOT NULL DEFAULT 0
    CHECK (llamadas >= 0),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
