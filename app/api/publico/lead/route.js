import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { z } from "zod";
import { sql } from "@/lib/db";
import { reservarCaptacionLead } from "@/lib/limites";
import { buscarLeadAbierto, sumarContactoRepetido } from "@/lib/leads-duplicados";
import { avisar } from "@/lib/notificaciones";
import { elegirAgenteReparto, programarPrimerContacto } from "@/lib/leads-alta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMITE_POR_HORA = 15;
const MINUTOS_PRIMER_CONTACTO = 30;

const esquema = z.object({
  nombre: z.string().trim().min(2).max(150),
  telefono: z.string().trim().min(7).max(25).regex(/^\+?[0-9\s().-]{7,25}$/),
  propiedad_id: z.string().regex(/^[1-9]\d{0,18}$/).nullish(),
  proyecto_id: z.string().regex(/^[1-9]\d{0,18}$/).nullish(),
  tipo_operacion: z.enum(["venta", "alquiler", "anticretico"]).nullish(),
  tipo_inmueble: z.string().trim().max(100).nullish(),
  zona: z.string().trim().max(120).nullish(),
  presupuesto_max: z.number().finite().min(0).max(1e12).nullish(),
  moneda: z.enum(["BOB", "USD"]).nullish(),
  utm: z.object({
    utm_source: z.string().trim().max(100).optional(),
    utm_medium: z.string().trim().max(100).optional(),
    utm_campaign: z.string().trim().max(100).optional(),
    utm_content: z.string().trim().max(100).optional(),
    utm_term: z.string().trim().max(100).optional()
  }).optional(),
  web: z.string().max(0).optional()
});

function ipDe(request) {
  const xff = request.headers.get("x-forwarded-for") || "";
  return xff.split(",")[0].trim() || request.headers.get("x-real-ip") || "desconocida";
}

export async function POST(request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return NextResponse.json({ error: "Se requiere JSON" }, { status: 415 });
    }

    const texto = await request.text();
    if (texto.length > 4096) {
      return NextResponse.json({ error: "Solicitud demasiado grande" }, { status: 413 });
    }

    let crudo;
    try { crudo = JSON.parse(texto); } catch {
      return NextResponse.json({ error: "Datos incorrectos" }, { status: 400 });
    }

    // Campo trampa: los bots lo llenan; se responde "ok" sin guardar.
    if (crudo && typeof crudo.web === "string" && crudo.web.length > 0) {
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const r = esquema.safeParse(crudo);
    if (!r.success) {
      return NextResponse.json({ error: "Revisa tu nombre y teléfono." }, { status: 400 });
    }
    const d = r.data;
    const u = d.utm || {};

    const hash = createHash("sha256")
      .update(`${process.env.SESSION_SECRET || ""}|${ipDe(request)}`)
      .digest("hex");

    const intentosCaptacion = await reservarCaptacionLead(hash);
    if (intentosCaptacion > LIMITE_POR_HORA) {
      return NextResponse.json(
        { error: "Demasiados envíos. Intenta más tarde o escríbenos por WhatsApp." },
        { status: 429 }
      );
    }

    const partes = [
      d.tipo_operacion && `Operación: ${d.tipo_operacion}`,
      d.tipo_inmueble && `Inmueble: ${d.tipo_inmueble}`,
      d.zona && `Zona: ${d.zona}`,
      d.presupuesto_max != null && `Presupuesto máx: ${d.presupuesto_max} ${d.moneda || "USD"}`
    ].filter(Boolean);
    const mensaje = ["Consulta desde el chat de la web", ...partes].join(" | ").slice(0, 1000);
    const pid = d.propiedad_id || null;
    let prop = null;
    if (pid) {
      try {
        [prop] = await sql`
          SELECT titulo, tipo, tipo_operacion, zona, moneda, precio::text AS precio
          FROM public.propiedades
          WHERE id = ${pid}::bigint AND estado_publicacion = 'publicada'`;
      } catch (e) {
        console.error("publico/lead propiedad:", e?.message);
      }
    }
    // Consulta desde la pagina de un proyecto: queda el nombre del
    // proyecto como origen, para saber que pagina trajo al cliente.
    let proyecto = null;
    if (!prop && d.proyecto_id) {
      try {
        [proyecto] = await sql`
          SELECT nombre FROM public.proyectos
          WHERE id = ${d.proyecto_id}::bigint AND estado <> 'cancelado'`;
      } catch (e) {
        console.error("publico/lead proyecto:", e?.code);
      }
    }
    const opProp = ["venta", "alquiler", "anticretico"].includes(prop?.tipo_operacion) ? prop.tipo_operacion : null;
    const opLead = d.tipo_operacion || opProp || null;
    const tipoLead = d.tipo_inmueble || prop?.tipo || null;
    const zonaLead = d.zona || null;
    const monedaLead = d.moneda || (["BOB", "USD"].includes(prop?.moneda) ? prop.moneda : "USD");
    const mensajeLead = prop
      ? ("Consulta desde la ficha web | Interesado en: " + prop.titulo + " (id " + pid + ", " + prop.precio + " " + prop.moneda + ")").slice(0, 1000)
      : proyecto
        ? ("Consulta desde la página del proyecto " + proyecto.nombre).slice(0, 1000)
        : mensaje;
    const origenDetalle = proyecto
      ? ("Proyecto: " + proyecto.nombre).slice(0, 120)
      : prop ? "Ficha de propiedad" : "Chat público";

    // Si ya hay un lead abierto con este teléfono, se suma una nota y no se crea otro.
    const existente = await buscarLeadAbierto(d.telefono);
    if (existente) {
      await sumarContactoRepetido(
        existente.id,
        pid ? `${mensaje} | Propiedad id: ${pid}` : mensaje
      );
      if (existente.agente_id) {
        await avisar(`agente:${existente.agente_id}`, "lead_repetido", "Un prospecto tuyo volvió a escribir. Respóndele pronto.", existente.id);
      }
      return NextResponse.json({ ok: true, id: String(existente.id) }, { status: 201 });
    }

    const [lead] = await sql`
      INSERT INTO public.leads (
        propiedad_id, agente_id, nombre_contacto, telefono,
        origen, origen_detalle, estado, prioridad,
        tipo_operacion, tipo_inmueble, zona,
        presupuesto_max, moneda, mensaje,
        creado_por_tipo, pagina_origen,
              utm_source, utm_medium, utm_campaign, utm_content, utm_term, campana_id
      )
      VALUES (
        (SELECT id FROM public.propiedades
          WHERE id = ${pid} AND estado_publicacion = 'publicada'),
        (SELECT ap.agente_id FROM public.agente_propiedades ap
          JOIN public.agentes a ON a.id = ap.agente_id
          WHERE ap.propiedad_id = ${pid} AND a.estado = 'activo'
          ORDER BY ap.asignado_en LIMIT 1),
        ${d.nombre}, ${d.telefono},
        'web', ${origenDetalle}, 'nuevo', 'media',
        ${opLead}, ${tipoLead}, ${zonaLead},
        ${d.presupuesto_max ?? null}, ${monedaLead}, ${mensajeLead},
        'sistema', ${proyecto ? "proyecto-web" : prop ? "ficha-web" : "chat-web"},
              ${u.utm_source || null}, ${u.utm_medium || null}, ${u.utm_campaign || null},
              ${u.utm_content || null}, ${u.utm_term || null},
              (SELECT id FROM public.marketing_campanas
                WHERE lower(codigo_utm) = lower(${u.utm_campaign || null}::text) LIMIT 1)
      )
      RETURNING id, agente_id
    `;

    // Reparto y tarea de primer contacto: si fallan, el lead ya quedó guardado.
    try {
      if (!lead.agente_id) {
        const agenteId = await elegirAgenteReparto();
        if (agenteId) {
          await sql`
            UPDATE public.leads
            SET agente_id = ${agenteId}, actualizado_en = NOW()
            WHERE id = ${lead.id}
          `;
        }
      }
      await programarPrimerContacto(lead.id, MINUTOS_PRIMER_CONTACTO);
    } catch (e) {
      console.error("publico/lead post-alta:", e);
    }

    return NextResponse.json({ ok: true, id: String(lead.id) }, { status: 201 });
  } catch (e) {
    console.error("publico/lead:", e);
    return NextResponse.json({ error: "No se pudo enviar. Intenta de nuevo." }, { status: 500 });
  }
}
