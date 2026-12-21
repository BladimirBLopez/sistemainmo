-- Una sola tabla para todos los limites de uso.
-- Reemplaza 8 tablas que hacian lo mismo:
--   usuario_login_intentos, admin_api_limites,
--   agente_api_limites, gemini_api_limites,
--   asistente_ia_limites_ip, asistente_ia_limite_diario,
--   lead_captacion_limites, propiedad_vistas_limites.
-- Los contadores son temporales: no se copian.

BEGIN;

CREATE TABLE public.limites_uso (
    ambito text NOT NULL
        CHECK (ambito ~ '^[a-z][a-z0-9_]{1,39}$'),
    clave text NOT NULL
        CHECK (char_length(clave) BETWEEN 1 AND 200),
    conteo integer NOT NULL DEFAULT 0
        CHECK (conteo >= 0),
    ventana_inicio timestamptz NOT NULL DEFAULT now(),
    bloqueado_hasta timestamptz,
    actualizado_en timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (ambito, clave)
);

CREATE INDEX limites_uso_limpieza_idx
    ON public.limites_uso (actualizado_en);

GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.limites_uso
    TO inmo_comercial, inmo_autenticacion;

DROP TABLE
    public.usuario_login_intentos,
    public.admin_api_limites,
    public.agente_api_limites,
    public.gemini_api_limites,
    public.asistente_ia_limites_ip,
    public.asistente_ia_limite_diario,
    public.lead_captacion_limites,
    public.propiedad_vistas_limites;

COMMIT;
