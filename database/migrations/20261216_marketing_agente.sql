ALTER TABLE public.marketing_contenidos
  ADD COLUMN IF NOT EXISTS agente_id bigint
    REFERENCES public.agentes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS marketing_contenidos_agente_idx
  ON public.marketing_contenidos (agente_id);
