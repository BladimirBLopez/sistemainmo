-- Paso 1: teléfono normalizado para evitar leads duplicados.
-- Para deshacer: DROP TRIGGER trg_leads_telefono_norm ON public.leads;
--   DROP FUNCTION public.leads_set_telefono_norm();
--   DROP FUNCTION public.normalizar_telefono_bo(TEXT);
--   DROP INDEX public.idx_leads_telefono_norm_abiertos;
--   ALTER TABLE public.leads DROP COLUMN telefono_norm;

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS telefono_norm TEXT;

CREATE OR REPLACE FUNCTION public.normalizar_telefono_bo(t TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  d TEXT;
  con_mas BOOLEAN;
BEGIN
  IF t IS NULL THEN RETURN NULL; END IF;
  con_mas := btrim(t) LIKE '+%';
  d := regexp_replace(t, '\D', '', 'g');
  IF d LIKE '00%' THEN d := substr(d, 3); con_mas := TRUE; END IF;
  IF d LIKE '591%' AND length(d) = 11 THEN RETURN '+' || d; END IF;
  IF NOT con_mas AND length(d) = 8 AND d ~ '^[2-467]' THEN
    RETURN '+591' || d;
  END IF;
  IF con_mas AND length(d) BETWEEN 8 AND 15 THEN RETURN '+' || d; END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.leads_set_telefono_norm()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.telefono_norm := public.normalizar_telefono_bo(NEW.telefono);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_leads_telefono_norm ON public.leads;
CREATE TRIGGER trg_leads_telefono_norm
  BEFORE INSERT OR UPDATE OF telefono ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.leads_set_telefono_norm();

UPDATE public.leads
SET telefono_norm = public.normalizar_telefono_bo(telefono)
WHERE telefono_norm IS NULL;

CREATE INDEX IF NOT EXISTS idx_leads_telefono_norm_abiertos
  ON public.leads (telefono_norm)
  WHERE telefono_norm IS NOT NULL AND estado NOT IN ('ganado', 'perdido');
