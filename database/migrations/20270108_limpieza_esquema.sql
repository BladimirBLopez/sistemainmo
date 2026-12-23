-- Limpieza del esquema (no toca datos).
--
-- 1. Índices que sobran: otro índice ya empieza por las mismas
--    columnas, así que la base usa ese y este solo ocupa espacio y
--    hace más lentos los guardados.
-- 2. Índices que faltan en relaciones que se consultan (contenidos
--    de una campaña, gastos por proveedor o etapa, contratos de un
--    asesor).
-- 3. Función sin uso: revocar_factor_mfa (nada la llama).

BEGIN;

DROP INDEX IF EXISTS public.cliente_propiedades_cliente_idx;     -- cubierto por cliente_propiedades_unica
DROP INDEX IF EXISTS public.proyecto_etapas_proyecto_idx;        -- cubierto por proyecto_etapas_proyecto_orden_idx
DROP INDEX IF EXISTS public.marketing_metricas_campana_idx;      -- cubierto por marketing_metricas_diarias_unicas

CREATE INDEX IF NOT EXISTS marketing_contenidos_campana_idx
    ON public.marketing_contenidos (campana_id) WHERE campana_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS proyecto_gastos_proveedor_idx
    ON public.proyecto_gastos (proveedor_id) WHERE proveedor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS proyecto_gastos_etapa_idx
    ON public.proyecto_gastos (etapa_id) WHERE etapa_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS contratos_agente_idx
    ON public.contratos (agente_id) WHERE agente_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.revocar_factor_mfa(bigint, bigint, text, bigint);

COMMIT;
