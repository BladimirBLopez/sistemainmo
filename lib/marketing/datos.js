import { sql } from "@/lib/db";
import { EMPRESA } from "@/lib/empresa";

const texto = (v, d = "") => String(v ?? d).trim();
const CODIGO = /[^a-zA-Z0-9_-]/g;

// Contacto que se imprime en PDF, imágenes y textos:
// el agente asignado (si tiene teléfono) o, si no, la empresa.
export async function contactoDePropiedad(propiedadId, agenteId = null) {
  const [a] = agenteId ? await sql`
    SELECT nombre_completo AS nombre, telefono
    FROM public.agentes
    WHERE id = ${agenteId} AND estado = 'activo'`
  : await sql`
    SELECT a.nombre_completo AS nombre, a.telefono
    FROM public.agente_propiedades ap
    JOIN public.agentes a ON a.id = ap.agente_id
    WHERE ap.propiedad_id = ${propiedadId}::bigint
      AND a.estado = 'activo'
    ORDER BY ap.asignado_en
    LIMIT 1`;

  const empresa = EMPRESA.whatsapp;
  const telefono = texto(a?.telefono);

  return {
    nombre: telefono ? texto(a?.nombre) : "",
    telefono: telefono || empresa,
    esAgente: Boolean(telefono)
  };
}

// Enlace público de la propiedad con UTM para medir qué publicación trae leads.
export function enlacePropiedad(origen, propiedadId, opciones = {}) {
  const { plataforma = "", medio = "social", campana = "", contenido = "" } = opciones;
  const url = new URL(`/propiedad/${propiedadId}`, origen);

  if (plataforma) {
    url.searchParams.set("utm_source", plataforma.replace(CODIGO, "").slice(0, 40));
    url.searchParams.set("utm_medium", medio.replace(CODIGO, "").slice(0, 40) || "social");
    url.searchParams.set(
      "utm_campaign",
      (campana.replace(CODIGO, "").slice(0, 60)) || "organico"
    );
    if (contenido) {
      url.searchParams.set("utm_content", contenido.replace(CODIGO, "").slice(0, 60));
    }
  }

  return url.toString();
}
