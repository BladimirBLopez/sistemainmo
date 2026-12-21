-- Vistas de propiedades: la tabla ya existe en Neon (se creo a
-- mano), pero no estaba en las migraciones. Asi una base nueva
-- (copia de prueba, otra sucursal) queda igual a la de produccion.
-- En produccion no cambia nada: solo se crea si falta.
--
-- Una fila por visitante, propiedad y dia (ON CONFLICT DO NOTHING
-- en /api/propiedades/[id]/vista evita contar dos veces).

BEGIN;

DO $vistas$
BEGIN
    -- Solo en una base nueva; la tabla de produccion no se toca.
    IF to_regclass('public.propiedad_vistas') IS NULL THEN
        CREATE TABLE public.propiedad_vistas (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            propiedad_id bigint NOT NULL
                REFERENCES public.propiedades (id) ON DELETE CASCADE,
            visitante text NOT NULL,
            dia date NOT NULL DEFAULT (now() AT TIME ZONE 'America/La_Paz')::date,
            creado_en timestamptz NOT NULL DEFAULT now()
        );

        CREATE UNIQUE INDEX propiedad_vistas_unica
            ON public.propiedad_vistas (propiedad_id, visitante, dia);
    END IF;
END
$vistas$;

GRANT SELECT, INSERT ON public.propiedad_vistas TO inmo_comercial;

COMMIT;
