import "server-only";

import { z } from "zod";
import { sql, sqlAuth } from "@/lib/db";
import { leerTokenUsuario } from "@/lib/auth-usuario";
import { elegirAgenteReparto, programarPrimerContacto } from "@/lib/leads-alta";
import { avisar } from "@/lib/notificaciones";
import { consumirLimite } from "@/lib/limites";
import { TIPOS } from "@/lib/tipos-propiedad";
import { DEPARTAMENTOS, NOMBRES_OPERACION } from "@/lib/captacion-opciones";

// Captacion: un dueno envia su propiedad, el equipo la
// revisa y la publica. Ver la funcion SQL
// enviar_propiedad_propietario.

export const MAX_FOTOS_PROPIETARIO = 8;
const ENVIOS_POR_DIA = 3;

const texto = (min, max) => z.string().trim().min(min).max(max);
const opcional = max => z.string().trim().max(max).optional()
  .transform(v => (v ? v : null));
const entero = z.number().int().min(0).max(50).nullish()
  .transform(v => v ?? null);
const superficie = z.number().min(0).max(10_000_000).nullish()
  .transform(v => v ?? null);

export const esquemaPublicacion = z.object({
  tipo: z.enum(TIPOS),
  tipo_operacion: z.enum(["venta", "alquiler", "anticretico"]),
  precio: z.number().positive().max(1e12),
  moneda: z.enum(["BOB", "USD"]),
  departamento: z.enum(DEPARTAMENTOS),
  ciudad: texto(2, 80),
  zona: texto(2, 120),
  direccion: opcional(200),
  dormitorios: entero,
  banos: entero,
  parqueos: entero,
  superficie_terreno_m2: superficie,
  superficie_construida_m2: superficie,
  descripcion: opcional(2000),
  telefono: z.string().trim().regex(/^\+?[0-9\s().-]{7,25}$/),
  acepta: z.literal(true)
}).strict();

function tituloAutomatico(d) {
  const tipo = d.tipo === "Galpon" ? "Galpón" : d.tipo;
  return `${tipo} en ${NOMBRES_OPERACION[d.tipo_operacion]} en ${d.zona}`.slice(0, 150);
}

// Devuelve { ok, id } o { error, status }.
export async function enviarPropiedad(token, entrada) {
  const identidad = await leerTokenUsuario(token);

  if (!identidad) return { error: "Inicia sesión para continuar.", status: 401 };

  const v = esquemaPublicacion.safeParse(entrada);

  if (!v.success) {
    return {
      error: "Revisa los datos marcados.",
      campo: v.error.issues[0]?.path?.[0],
      status: 400
    };
  }

  const d = v.data;

  const limite = await consumirLimite({
    ambito: "publicar",
    clave: identidad.id,
    maximo: ENVIOS_POR_DIA,
    segundos: 86400
  });

  if (!limite.permitido) {
    return { error: "Ya enviaste 3 propiedades hoy. Intenta mañana.", status: 429 };
  }

  const agente = await elegirAgenteReparto();

  let fila;

  try {
    [fila] = await sqlAuth`
    SELECT propiedad_id::text, lead_id::text
    FROM public.enviar_propiedad_propietario(
      ${identidad.id}::bigint, ${identidad.version}::bigint, ${identidad.hash},
      ${agente}::bigint, ${tituloAutomatico(d)}, ${d.tipo}, ${d.tipo_operacion},
      ${d.precio}::numeric, ${d.moneda}, ${d.departamento}, ${d.ciudad}, ${d.zona},
      ${d.direccion}, ${d.dormitorios}::int, ${d.banos}::int, ${d.parqueos}::int,
      ${d.superficie_terreno_m2}::numeric, ${d.superficie_construida_m2}::numeric,
      ${d.descripcion}, ${d.telefono}
    )
  `;
  } catch (error) {
    if (String(error?.message).includes("ficha_existente")) {
      return {
        error: "Ya tienes una ficha con nosotros. Escríbenos y te enviamos tu invitación para entrar.",
        status: 409
      };
    }

    throw error;
  }

  if (!fila) {
    return { error: "No se pudo registrar. Vuelve a iniciar sesión.", status: 401 };
  }

  // Tarea "Contactar" en 2 horas: avisa al agente y al admin.
  await programarPrimerContacto(fila.lead_id, 120).catch(e =>
    console.error("captacion: primer contacto", e?.message)
  );

  await avisar(
    "admin",
    "propiedad_por_revisar",
    `Nueva propiedad por revisar: ${tituloAutomatico(d)}.`,
    fila.lead_id
  );

  return { ok: true, id: fila.propiedad_id };
}

// Propiedades que el cliente envio como dueno.
export async function listarPropiedadesPropietario(clienteId) {
  return sql`
    SELECT
      p.id::text AS id, p.titulo, p.tipo, p.tipo_operacion,
      p.precio::text AS precio, p.moneda, p.ciudad, p.zona,
      p.estado_publicacion, p.estado_comercial,
      p.creado_en::date::text AS enviada,
      (SELECT i.secure_url FROM public.propiedad_imagenes i
        WHERE i.propiedad_id = p.id
        ORDER BY i.es_portada DESC, i.orden LIMIT 1) AS foto
    FROM public.cliente_propiedades cp
    JOIN public.propiedades p ON p.id = cp.propiedad_id
    WHERE cp.cliente_id = ${clienteId}::bigint
      AND cp.relacion = 'propietario'
    ORDER BY p.creado_en DESC
  `;
}

// El dueno solo sube fotos a SUS propiedades en revision,
// hasta el maximo permitido.
export async function puedeSubirFotoPropietario(cliente, propiedadId) {
  const [fila] = await sql`
    SELECT 1
    FROM public.cliente_propiedades cp
    JOIN public.propiedades p ON p.id = cp.propiedad_id
    WHERE cp.cliente_id = ${cliente.id}::bigint
      AND cp.propiedad_id = ${propiedadId}::bigint
      AND cp.relacion = 'propietario'
      AND p.estado_publicacion = 'pendiente'
      AND (SELECT count(*) FROM public.propiedad_imagenes i
           WHERE i.propiedad_id = p.id) < ${MAX_FOTOS_PROPIETARIO}
  `;

  return Boolean(fila);
}
