import { sql } from "@/lib/db";
import { validarLead } from "@/lib/validacion-lead";
import {
  agenteTieneCliente,
  agenteTienePropiedad
} from "@/lib/autorizacion-agente";
import { buscarLeadAbierto, sumarContactoRepetido } from "@/lib/leads-duplicados";
import { elegirAgenteReparto, programarPrimerContacto } from "@/lib/leads-alta";
import {
  error, idValido, noEncontrado, responder, texto
} from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";

// Leads y sus actividades: una sola logica para el panel
// administrativo y el espacio del asesor. El asesor solo ve y
// cambia sus propios leads (actor.alcance); el admin, todos.

const ESTADOS_LEAD = [
  "nuevo", "contactado", "calificado",
  "visita_programada", "negociacion",
  "ganado", "perdido", "pausado"
];
const PRIORIDADES = ["baja", "media", "alta", "urgente"];
const TIPOS_ACTIVIDAD = [
  "nota", "llamada", "whatsapp", "correo",
  "reunion", "visita", "tarea", "otro"
];
const ESTADOS_ACTIVIDAD = ["pendiente", "completada", "cancelada"];

const formatearLead = l => ({
  ...l,
  id: String(l.id),
  cliente_id: texto(l.cliente_id),
  propiedad_id: texto(l.propiedad_id),
  agente_id: texto(l.agente_id)
});

const formatearActividad = a => ({
  ...a,
  id: String(a.id),
  lead_id: String(a.lead_id)
});

function validarDatosLead(datos) {
  const validacion = validarLead.safeParse(datos);

  if (!validacion.success) {
    return {
      respuesta: responder({
        error: "Datos inválidos",
        campo: validacion.error.issues[0]?.path?.[0]
      }, 400)
    };
  }

  return { p: validacion.data };
}

// Responsable que el admin elige en el formulario (el asesor no
// puede cambiarlo: siempre queda el mismo).
function agenteElegido(actor, datos) {
  if (actor.alcance) return { agenteId: actor.alcance };

  const agenteId = datos.agente_id == null || datos.agente_id === ""
    ? null : String(datos.agente_id);

  return agenteId && !idValido(agenteId)
    ? { respuesta: error("Agente inválido") }
    : { agenteId };
}

// Cliente, propiedad y responsable deben existir; para el asesor,
// el cliente y la propiedad ademas deben estar asignados a el.
async function verificarRelaciones(actor, p, agenteId) {
  if (p.cliente_id) {
    const existe = actor.alcance
      ? await agenteTieneCliente(actor.alcance, p.cliente_id)
      : (await sql`SELECT 1 FROM public.clientes WHERE id = ${p.cliente_id}`).length > 0;

    if (!existe) return noEncontrado(actor, "Cliente no encontrado");
  }

  if (p.propiedad_id) {
    const existe = actor.alcance
      ? await agenteTienePropiedad(actor.alcance, p.propiedad_id)
      : (await sql`SELECT 1 FROM public.propiedades WHERE id = ${p.propiedad_id}`).length > 0;

    if (!existe) return noEncontrado(actor, "Propiedad no encontrada", "asignada");
  }

  if (agenteId && !actor.alcance) {
    const [agente] = await sql`
      SELECT 1 FROM public.agentes
      WHERE id = ${agenteId} AND estado = 'activo'
    `;

    if (!agente) return error("Agente no encontrado o inactivo", 404);
  }

  return null;
}

export async function listarLeads(actor, request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const estado = url.searchParams.get("estado") || "";
  const prioridad = url.searchParams.get("prioridad") || "";
  // Filtro por asesor: solo para el admin.
  const agente = actor.alcance || url.searchParams.get("agente_id") || "";

  if (
    (estado && !ESTADOS_LEAD.includes(estado)) ||
    (prioridad && !PRIORIDADES.includes(prioridad))
  ) {
    return error("Filtro inválido");
  }

  if (agente && !idValido(agente)) return error("Agente inválido");

  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  try {
    const leads = await sql`
      SELECT
        l.*,
        a.nombre_completo AS agente_nombre,
        (
          SELECT COUNT(*)::int
          FROM public.lead_actividades la
          WHERE la.lead_id = l.id
        ) AS total_actividades
      FROM public.leads l
      LEFT JOIN public.agentes a ON a.id = l.agente_id
      WHERE
        (
          ${q} = ''
          OR l.nombre_contacto ILIKE ${patron}
          OR l.telefono ILIKE ${patron}
          OR COALESCE(l.email, '') ILIKE ${patron}
          OR COALESCE(l.ciudad, '') ILIKE ${patron}
        )
        AND (${estado} = '' OR l.estado = ${estado})
        AND (${prioridad} = '' OR l.prioridad = ${prioridad})
        AND (
          ${agente || null}::bigint IS NULL
          OR l.agente_id = ${agente || null}::bigint
        )
      ORDER BY l.actualizado_en DESC
      LIMIT 200
    `;

    return responder({
      ok: true,
      total: leads.length,
      leads: leads.map(formatearLead)
    });
  } catch {
    return error("No se pudieron consultar los leads", 503);
  }
}

export async function crearLead(actor, request) {
  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return respuesta;

  const { p, respuesta: invalido } = validarDatosLead(datos);
  if (invalido) return invalido;

  const elegido = agenteElegido(actor, datos);
  if (elegido.respuesta) return elegido.respuesta;

  let agenteId = elegido.agenteId;

  try {
    const problema = await verificarRelaciones(actor, p, agenteId);
    if (problema) return problema;

    const existente = await buscarLeadAbierto(p.telefono);

    if (existente) {
      await sumarContactoRepetido(
        existente.id,
        `${actor.alcance ? "Un agente" : "El administrador"} intentó registrarlo de nuevo: ${p.nombre_contacto}`
      );
      return error("Ya existe un prospecto abierto con ese teléfono", 409);
    }

    if (!agenteId) {
      const reparto = await elegirAgenteReparto();
      agenteId = reparto ? String(reparto) : null;
    }

    const observacion = actor.alcance
      ? "Lead captado por el agente"
      : "Asignación inicial desde administrador";

    const [lead] = await sql`
      WITH nuevo AS (
        INSERT INTO public.leads (
          cliente_id, propiedad_id, agente_id,
          nombre_contacto, telefono, email,
          origen, origen_detalle, estado, prioridad,
          tipo_operacion, tipo_inmueble,
          departamento, ciudad, zona,
          presupuesto_min, presupuesto_max, moneda,
          mensaje, motivo_perdida,
          creado_por_tipo, creado_por_agente_id
        )
        VALUES (
          ${p.cliente_id}, ${p.propiedad_id}, ${agenteId},
          ${p.nombre_contacto}, ${p.telefono}, ${p.email},
          ${p.origen}, ${p.origen_detalle}, ${p.estado}, ${p.prioridad},
          ${p.tipo_operacion}, ${p.tipo_inmueble},
          ${p.departamento}, ${p.ciudad}, ${p.zona},
          ${p.presupuesto_min}, ${p.presupuesto_max}, ${p.moneda},
          ${p.mensaje}, ${p.motivo_perdida},
          ${actor.tipo}, ${actor.alcance}
        )
        RETURNING id
      ),
      -- Sin RETURNING: el rol comercial puede escribir el
      -- historial pero no leerlo.
      historial AS (
        INSERT INTO public.lead_asignaciones_historial (
          lead_id, agente_nuevo_id, actor_tipo,
          actor_agente_id, observacion
        )
        SELECT id, ${agenteId}::bigint, ${actor.tipo},
          ${actor.alcance}::bigint, ${observacion}
        FROM nuevo
        WHERE ${agenteId}::bigint IS NOT NULL
      )
      SELECT id FROM nuevo
    `;

    try {
      await programarPrimerContacto(lead.id, 1440);
    } catch (e) {
      console.error("No se pudo programar el primer contacto", e?.code);
    }

    return responder({
      ok: true,
      id: String(lead.id),
      mensaje: "Lead registrado correctamente"
    }, 201);
  } catch (e) {
    console.error("Error al registrar lead:", actor.tipo, e?.code);
    return error("No se pudo registrar el lead", 503);
  }
}

export async function verLead(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  try {
    const [lead] = await sql`
      SELECT
        l.*,
        a.nombre_completo AS agente_nombre,
        c.nombre_completo AS cliente_nombre,
        p.titulo AS propiedad_titulo
      FROM public.leads l
      LEFT JOIN public.agentes a ON a.id = l.agente_id
      LEFT JOIN public.clientes c ON c.id = l.cliente_id
      LEFT JOIN public.propiedades p ON p.id = l.propiedad_id
      WHERE l.id = ${id}
        AND (${actor.alcance}::bigint IS NULL OR l.agente_id = ${actor.alcance}::bigint)
      LIMIT 1
    `;

    if (!lead) return noEncontrado(actor, "Lead no encontrado");

    return responder({ ok: true, lead: formatearLead(lead) });
  } catch {
    return error("No se pudo consultar el lead", 503);
  }
}

export async function editarLead(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return respuesta;

  const { p, respuesta: invalido } = validarDatosLead(datos);
  if (invalido) return invalido;

  const { agenteId, respuesta: agenteInvalido } = agenteElegido(actor, datos);
  if (agenteInvalido) return agenteInvalido;

  try {
    const problema = await verificarRelaciones(actor, p, agenteId);
    if (problema) return problema;

    const [resultado] = await sql`
      WITH anterior AS (
        SELECT id, agente_id, estado
        FROM public.leads
        WHERE id = ${id}
          AND (${actor.alcance}::bigint IS NULL OR agente_id = ${actor.alcance}::bigint)
      ),
      actualizado AS (
        UPDATE public.leads l
        SET
          cliente_id = ${p.cliente_id},
          propiedad_id = ${p.propiedad_id},
          agente_id = ${agenteId},
          nombre_contacto = ${p.nombre_contacto},
          telefono = ${p.telefono},
          email = ${p.email},
          origen = ${p.origen},
          origen_detalle = ${p.origen_detalle},
          estado = ${p.estado},
          prioridad = ${p.prioridad},
          tipo_operacion = ${p.tipo_operacion},
          tipo_inmueble = ${p.tipo_inmueble},
          departamento = ${p.departamento},
          ciudad = ${p.ciudad},
          zona = ${p.zona},
          presupuesto_min = ${p.presupuesto_min},
          presupuesto_max = ${p.presupuesto_max},
          moneda = ${p.moneda},
          mensaje = ${p.mensaje},
          motivo_perdida = ${p.motivo_perdida},
          actualizado_en = NOW()
        FROM anterior a
        WHERE l.id = a.id
        RETURNING l.id, l.agente_id, l.estado
      ),
      historial AS (
        INSERT INTO public.lead_asignaciones_historial (
          lead_id, agente_anterior_id, agente_nuevo_id,
          actor_tipo, actor_agente_id, observacion
        )
        SELECT u.id, a.agente_id, u.agente_id,
          ${actor.tipo}, ${actor.alcance}::bigint,
          'Responsable actualizado desde administración'
        FROM actualizado u
        JOIN anterior a ON a.id = u.id
        WHERE a.agente_id IS DISTINCT FROM u.agente_id
      ),
      actividad AS (
        INSERT INTO public.lead_actividades (
          lead_id, tipo, titulo, descripcion, estado,
          creado_por_tipo, creado_por_agente_id
        )
        SELECT u.id, 'cambio_estado', 'Cambio de estado',
          'Estado anterior: ' || a.estado ||
          '. Nuevo estado: ' || u.estado,
          'completada', ${actor.tipo}, ${actor.alcance}::bigint
        FROM actualizado u
        JOIN anterior a ON a.id = u.id
        WHERE a.estado IS DISTINCT FROM u.estado
        RETURNING id
      )
      SELECT id FROM actualizado
    `;

    if (!resultado) return noEncontrado(actor, "Lead no encontrado");

    return responder({
      ok: true,
      id: String(resultado.id),
      mensaje: "Lead actualizado correctamente"
    });
  } catch {
    return error("No se pudo actualizar el lead", 503);
  }
}

function leerActividad(datos) {
  const tipo = datos.tipo;
  const titulo = typeof datos.titulo === "string" ? datos.titulo.trim() : "";

  let descripcion = null;

  if (datos.descripcion != null && datos.descripcion !== "") {
    if (typeof datos.descripcion !== "string") {
      return { respuesta: error("Descripción inválida") };
    }
    descripcion = datos.descripcion.trim() || null;
  }

  let programado = null;

  if (datos.programado_en != null && datos.programado_en !== "") {
    programado = typeof datos.programado_en === "string"
      ? new Date(datos.programado_en) : null;

    if (!programado || Number.isNaN(programado.getTime())) {
      return { respuesta: error("Fecha inválida") };
    }
  }

  const estado = datos.estado || (programado ? "pendiente" : "completada");

  if (
    !TIPOS_ACTIVIDAD.includes(tipo) ||
    titulo.length < 2 ||
    titulo.length > 160 ||
    (descripcion && descripcion.length > 3000) ||
    !ESTADOS_ACTIVIDAD.includes(estado)
  ) {
    return { respuesta: error("Datos de actividad inválidos") };
  }

  if (tipo === "visita" && !programado) {
    return { respuesta: error("Las visitas requieren fecha y hora programada") };
  }

  return { actividad: { tipo, titulo, descripcion, estado, programado } };
}

// Una visita pendiente no puede chocar con otra del mismo
// asesor (margen de 60 minutos) ni estar en el pasado.
async function validarHorarioVisita(leadId, programado) {
  if (programado.getTime() < Date.now() - 5 * 60 * 1000) {
    return error("La visita no puede ser en una fecha pasada");
  }

  try {
    const fecha = programado.toISOString();
    const [choque] = await sql`
      SELECT 1
      FROM public.lead_actividades v
      JOIN public.leads lv ON lv.id = v.lead_id
      WHERE lv.agente_id = (SELECT agente_id FROM public.leads WHERE id = ${leadId})
        AND v.tipo = 'visita' AND v.estado = 'pendiente'
        AND v.programado_en > ${fecha}::timestamptz - INTERVAL '60 minutes'
        AND v.programado_en < ${fecha}::timestamptz + INTERVAL '60 minutes'
      LIMIT 1
    `;

    return choque
      ? error("El asesor ya tiene otra visita a esa hora (margen de 60 min)", 409)
      : null;
  } catch {
    return error("No se pudo validar el horario", 503);
  }
}

export async function crearActividad(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  const { datos, respuesta } = await leerCambio(request, 8192);
  if (respuesta) return respuesta;

  const { actividad: a, respuesta: invalida } = leerActividad(datos);
  if (invalida) return invalida;

  if (a.tipo === "visita" && a.estado === "pendiente") {
    const problema = await validarHorarioVisita(id, a.programado);
    if (problema) return problema;
  }

  try {
    const [actividad] = await sql`
      WITH nueva AS (
        INSERT INTO public.lead_actividades (
          lead_id, tipo, titulo, descripcion, estado,
          programado_en, completado_en,
          creado_por_tipo, creado_por_agente_id
        )
        SELECT
          l.id, ${a.tipo}, ${a.titulo}, ${a.descripcion},
          ${a.estado}, ${a.programado},
          CASE WHEN ${a.estado} = 'completada' THEN NOW() ELSE NULL END,
          ${actor.tipo}, ${actor.alcance}::bigint
        FROM public.leads l
        WHERE l.id = ${id}
          AND (${actor.alcance}::bigint IS NULL OR l.agente_id = ${actor.alcance}::bigint)
        RETURNING *
      ),
      actualizado AS (
        UPDATE public.leads l
        SET
          proximo_seguimiento_en = (
            SELECT MIN(seguimiento.fecha)
            FROM (
              SELECT la.programado_en AS fecha
              FROM public.lead_actividades la
              WHERE la.lead_id = l.id
                AND la.estado = 'pendiente'
                AND la.programado_en IS NOT NULL
              UNION ALL
              SELECT n.programado_en AS fecha
              WHERE n.estado = 'pendiente'
                AND n.programado_en IS NOT NULL
            ) AS seguimiento
          ),
          ultimo_contacto_en = CASE
            WHEN n.estado = 'completada'
              AND n.tipo IN ('llamada', 'whatsapp', 'correo', 'reunion', 'visita')
              THEN COALESCE(n.completado_en, NOW())
            ELSE l.ultimo_contacto_en
          END,
          estado = CASE
            WHEN n.tipo = 'visita' AND n.estado = 'pendiente'
              AND l.estado IN ('nuevo', 'contactado', 'calificado')
              THEN 'visita_programada'
            WHEN n.estado = 'completada'
              AND n.tipo IN ('llamada', 'whatsapp', 'correo', 'reunion', 'visita')
              AND l.estado = 'nuevo'
              THEN 'contactado'
            ELSE l.estado
          END,
          actualizado_en = NOW()
        FROM nueva n
        WHERE l.id = n.lead_id
        RETURNING l.id
      )
      SELECT n.* FROM nueva n
      JOIN actualizado u ON u.id = n.lead_id
    `;

    if (!actividad) return noEncontrado(actor, "Lead no encontrado");

    return responder({ ok: true, actividad: formatearActividad(actividad) }, 201);
  } catch {
    return error("No se pudo registrar la actividad", 503);
  }
}

export async function cambiarEstadoActividad(actor, request, { params }) {
  const { id, actividadId } = await params;
  if (!idValido(id, actividadId)) return error("ID inválido");

  const { datos, respuesta } = await leerCambio(request, 2048);
  if (respuesta) return respuesta;

  if (!ESTADOS_ACTIVIDAD.includes(datos.estado)) {
    return error("Estado de actividad inválido");
  }

  const nuevoEstado = datos.estado;

  try {
    const [resultado] = await sql`
      WITH anterior AS (
        SELECT la.id, la.lead_id, la.estado AS estado_anterior
        FROM public.lead_actividades la
        JOIN public.leads l ON l.id = la.lead_id
        WHERE la.id = ${actividadId}
          AND la.lead_id = ${id}
          AND (${actor.alcance}::bigint IS NULL OR l.agente_id = ${actor.alcance}::bigint)
      ),
      actualizada AS (
        UPDATE public.lead_actividades la
        SET
          estado = ${nuevoEstado},
          completado_en = CASE
            WHEN ${nuevoEstado} = 'completada'
              THEN COALESCE(la.completado_en, NOW())
            ELSE NULL
          END
        FROM anterior a
        WHERE la.id = a.id
        RETURNING
          la.id, la.lead_id, la.tipo, la.titulo,
          la.estado, la.programado_en, la.completado_en
      ),
      registro AS (
        INSERT INTO public.lead_actividades (
          lead_id, tipo, titulo, descripcion, estado,
          completado_en, creado_por_tipo, creado_por_agente_id
        )
        SELECT
          u.lead_id,
          'cambio_estado',
          'Cambio de estado de actividad',
          'Actividad "' || u.titulo ||
          '" cambió de ' || a.estado_anterior ||
          ' a ' || u.estado,
          'completada',
          NOW(),
          ${actor.tipo},
          ${actor.alcance}::bigint
        FROM actualizada u
        JOIN anterior a ON a.id = u.id
        WHERE a.estado_anterior IS DISTINCT FROM u.estado
        RETURNING id
      ),
      lead_actualizado AS (
        UPDATE public.leads l
        SET
          proximo_seguimiento_en = (
            SELECT MIN(s.fecha)
            FROM (
              SELECT la.programado_en AS fecha
              FROM public.lead_actividades la
              WHERE la.lead_id = l.id
                AND la.id <> u.id
                AND la.estado = 'pendiente'
                AND la.programado_en IS NOT NULL
              UNION ALL
              SELECT u.programado_en
              WHERE u.estado = 'pendiente'
                AND u.programado_en IS NOT NULL
            ) s
          ),
          ultimo_contacto_en = (
            SELECT MAX(c.fecha)
            FROM (
              SELECT la.completado_en AS fecha
              FROM public.lead_actividades la
              WHERE la.lead_id = l.id
                AND la.id <> u.id
                AND la.estado = 'completada'
                AND la.tipo IN ('llamada', 'whatsapp', 'correo', 'reunion', 'visita')
                AND la.completado_en IS NOT NULL
              UNION ALL
              SELECT u.completado_en
              WHERE u.estado = 'completada'
                AND u.tipo IN ('llamada', 'whatsapp', 'correo', 'reunion', 'visita')
                AND u.completado_en IS NOT NULL
            ) c
          ),
          estado = CASE
            WHEN u.tipo = 'visita' AND u.estado = 'pendiente'
              AND l.estado IN ('nuevo', 'contactado', 'calificado')
              THEN 'visita_programada'
            WHEN u.tipo = 'visita' AND u.estado = 'cancelada'
              AND l.estado = 'visita_programada'
              AND NOT EXISTS (
                SELECT 1 FROM public.lead_actividades v
                WHERE v.lead_id = l.id AND v.id <> u.id
                  AND v.tipo = 'visita' AND v.estado = 'pendiente'
              )
              THEN 'calificado'
            WHEN u.tipo = 'visita' AND u.estado = 'completada'
              AND l.estado = 'visita_programada'
              AND NOT EXISTS (
                SELECT 1 FROM public.lead_actividades v
                WHERE v.lead_id = l.id AND v.id <> u.id
                  AND v.tipo = 'visita' AND v.estado = 'pendiente'
              )
              THEN 'negociacion'
            WHEN u.estado = 'completada'
              AND u.tipo IN ('llamada', 'whatsapp', 'correo', 'reunion', 'visita')
              AND l.estado = 'nuevo'
              THEN 'contactado'
            ELSE l.estado
          END,
          actualizado_en = NOW()
        FROM actualizada u
        WHERE l.id = u.lead_id
        RETURNING l.id
      )
      SELECT u.*
      FROM actualizada u
      JOIN lead_actualizado l ON l.id = u.lead_id
    `;

    if (!resultado) return noEncontrado(actor, "Actividad no encontrada", "asignada");

    return responder({
      ok: true,
      actividad: formatearActividad(resultado),
      mensaje: "Actividad actualizada correctamente"
    });
  } catch {
    return error("No se pudo actualizar la actividad", 503);
  }
}
