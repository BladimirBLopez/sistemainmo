-- Contactos: una sola ficha por persona.
--
-- Antes un interesado (lead) podia quedar suelto y habia que
-- "convertirlo en cliente" a mano; y el perfil (comprador,
-- propietario...) se marcaba con casillas. Ahora:
--   * Todo interesado queda unido a su contacto al registrarse
--     (por celular, o por correo si no hay celular valido). Si
--     la persona no existe, el contacto se crea solo.
--   * Lo que es cada persona se calcula de lo que hizo:
--       Interesado  -> tiene una consulta abierta
--       Cliente     -> compro o tiene una reserva vigente
--       Propietario -> tiene un inmueble suyo registrado
--   * Las "preferencias de busqueda" de la ficha pasan a ser
--     consultas (leads): lo que busca una persona vive en un
--     solo lugar. No se borra nada.

BEGIN;

-- 1. Celular normalizado del contacto (mismo criterio que leads).
ALTER TABLE public.clientes ADD COLUMN telefono_norm text;

CREATE FUNCTION public.clientes_set_telefono_norm()
RETURNS trigger
LANGUAGE plpgsql
AS $func$
BEGIN
    NEW.telefono_norm := public.normalizar_telefono_bo(NEW.telefono);
    RETURN NEW;
END
$func$;

CREATE TRIGGER trg_clientes_telefono_norm
BEFORE INSERT OR UPDATE OF telefono ON public.clientes
FOR EACH ROW EXECUTE FUNCTION public.clientes_set_telefono_norm();

UPDATE public.clientes SET telefono_norm = public.normalizar_telefono_bo(telefono);

CREATE INDEX clientes_telefono_norm_idx ON public.clientes (telefono_norm)
    WHERE telefono_norm IS NOT NULL;
CREATE INDEX clientes_email_idx ON public.clientes (lower(btrim(email)))
    WHERE email IS NOT NULL;

GRANT SELECT (telefono_norm) ON public.clientes TO inmo_comercial;

-- Los perfiles ya no se marcan a mano (se calculan abajo).
ALTER TABLE public.clientes ALTER COLUMN roles SET DEFAULT ARRAY['otro'];

-- 2. Buscar (o crear) el contacto de una persona.
CREATE FUNCTION public.contacto_de(
    p_nombre text, p_telefono text, p_email text,
    p_departamento text, p_ciudad text, p_zona text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
DECLARE
    v_norm text := public.normalizar_telefono_bo(p_telefono);
    v_email text := nullif(lower(btrim(p_email)), '');
    v_id bigint;
BEGIN
    IF v_norm IS NOT NULL THEN
        SELECT id INTO v_id FROM public.clientes
        WHERE telefono_norm = v_norm
        ORDER BY (estado = 'activo') DESC, actualizado_en DESC
        LIMIT 1;
    END IF;

    IF v_id IS NULL AND v_email IS NOT NULL THEN
        SELECT id INTO v_id FROM public.clientes
        WHERE lower(btrim(email)) = v_email
        ORDER BY (estado = 'activo') DESC, actualizado_en DESC
        LIMIT 1;
    END IF;

    IF v_id IS NULL THEN
        INSERT INTO public.clientes (
            nombre_completo, telefono, email, departamento, ciudad, zona, roles, estado
        ) VALUES (
            CASE WHEN char_length(btrim(p_nombre)) >= 2 THEN left(btrim(p_nombre), 150) ELSE 'Sin nombre' END,
            coalesce(nullif(btrim(p_telefono), ''), 'Sin celular'),
            v_email, p_departamento, p_ciudad, p_zona,
            ARRAY['buscador'], 'activo'
        )
        RETURNING id INTO v_id;
    END IF;

    RETURN v_id;
END
$func$;

REVOKE ALL ON FUNCTION public.contacto_de(text, text, text, text, text, text) FROM PUBLIC;

-- 3. Todo interesado nuevo queda unido a su contacto.
CREATE FUNCTION public.leads_unir_contacto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $func$
BEGIN
    IF NEW.cliente_id IS NULL THEN
        NEW.cliente_id := public.contacto_de(
            NEW.nombre_contacto, NEW.telefono, NEW.email,
            NEW.departamento, NEW.ciudad, NEW.zona
        );
    END IF;
    RETURN NEW;
END
$func$;

-- (se ejecuta despues de trg_leads_telefono_norm: orden alfabetico)
CREATE TRIGGER trg_leads_unir_contacto
BEFORE INSERT ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.leads_unir_contacto();

-- Los interesados que ya existen, en orden de llegada.
DO $$
DECLARE
    l record;
BEGIN
    FOR l IN SELECT id, nombre_contacto, telefono, email, departamento, ciudad, zona
             FROM public.leads WHERE cliente_id IS NULL ORDER BY creado_en, id
    LOOP
        UPDATE public.leads
        SET cliente_id = public.contacto_de(
                l.nombre_contacto, l.telefono, l.email, l.departamento, l.ciudad, l.zona)
        WHERE id = l.id;
    END LOOP;
END
$$;

-- 4. Preferencias de busqueda -> consultas (solo si esa persona
--    no tiene ya una consulta abierta). La tabla queda sin uso.
INSERT INTO public.leads (
    cliente_id, nombre_contacto, telefono, email, origen, origen_detalle,
    estado, prioridad, tipo_operacion, tipo_inmueble, departamento, ciudad, zona,
    presupuesto_min, presupuesto_max, moneda, mensaje, creado_por_tipo, creado_en
)
SELECT c.id, c.nombre_completo, c.telefono, c.email, 'otro', 'Preferencia de la ficha',
       'calificado', 'media', i.tipo_operacion, i.tipo_inmueble, i.departamento, i.ciudad, i.zona,
       i.presupuesto_min, i.presupuesto_max, coalesce(i.moneda, 'USD'), i.notas, 'sistema', i.creado_en
FROM public.cliente_intereses i
JOIN public.clientes c ON c.id = i.cliente_id
WHERE char_length(btrim(c.nombre_completo)) >= 2
  AND NOT EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.cliente_id = c.id AND l.estado NOT IN ('ganado', 'perdido')
  );

COMMENT ON TABLE public.cliente_intereses IS
    'Sin uso desde 2027-01: lo que busca una persona se guarda como consulta (leads).';

-- 5. Lo que es cada persona, calculado.
CREATE FUNCTION public.etiquetas_contacto(p_cliente bigint)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $func$
    SELECT array_remove(ARRAY[
        CASE WHEN EXISTS (
            SELECT 1 FROM public.ventas v
            WHERE v.cliente_id = p_cliente AND v.estado IN ('activa', 'completada')
        ) OR EXISTS (
            SELECT 1 FROM public.reservas r
            WHERE r.cliente_id = p_cliente AND r.estado = 'activa'
        ) THEN 'cliente' END,
        CASE WHEN EXISTS (
            SELECT 1 FROM public.cliente_propiedades cp
            WHERE cp.cliente_id = p_cliente AND cp.relacion = 'propietario'
        ) THEN 'propietario' END,
        CASE WHEN EXISTS (
            SELECT 1 FROM public.leads l
            WHERE l.cliente_id = p_cliente AND l.estado NOT IN ('ganado', 'perdido')
        ) THEN 'interesado' END
    ], NULL);
$func$;

GRANT EXECUTE ON FUNCTION public.etiquetas_contacto(bigint) TO inmo_comercial;

-- 6. Que contactos ve un asesor: los asignados y los de sus
--    consultas (sin tener que asignarlos a mano).
CREATE FUNCTION public.agente_ve_contacto(p_agente bigint, p_cliente bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $func$
    SELECT EXISTS (
        SELECT 1 FROM public.agente_clientes ac
        WHERE ac.agente_id = p_agente AND ac.cliente_id = p_cliente
    ) OR EXISTS (
        SELECT 1 FROM public.leads l
        WHERE l.agente_id = p_agente AND l.cliente_id = p_cliente
    );
$func$;

GRANT EXECUTE ON FUNCTION public.agente_ve_contacto(bigint, bigint) TO inmo_comercial;

COMMIT;
