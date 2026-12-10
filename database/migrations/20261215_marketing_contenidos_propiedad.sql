ALTER TABLE public.marketing_contenidos
  ADD COLUMN IF NOT EXISTS propiedad_id bigint
    REFERENCES public.propiedades(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS generado_por_ia boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS marketing_contenidos_propiedad_idx
  ON public.marketing_contenidos (propiedad_id);
