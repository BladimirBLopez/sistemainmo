-- Comisiones: saber cuales ya se pagaron al asesor.
-- El asesor ve en "Mis comisiones" lo que tiene por cobrar y lo
-- cobrado; el administrador marca cada una como pagada.

BEGIN;

ALTER TABLE public.ventas
    ADD COLUMN comision_pagada_en date;

COMMIT;
