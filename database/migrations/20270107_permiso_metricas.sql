-- Marketing: guardar el rendimiento del día fallaba siempre.
-- La API guarda con "si ya existe ese día, lo actualiza" (ON CONFLICT
-- DO UPDATE) y para eso el rol comercial necesita permiso de UPDATE
-- en las columnas que se actualizan. Solo tenía INSERT y SELECT.

BEGIN;

GRANT UPDATE (
    alcance, impresiones, clics, interacciones, mensajes,
    leads_reportados, conversiones_reportadas, gasto_reportado,
    moneda, actualizado_en
) ON public.marketing_metricas_diarias TO inmo_comercial;

COMMIT;
