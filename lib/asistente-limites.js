import { createHash } from "crypto";
import { sql } from "@/lib/db";

const POR_HORA = 25;
const POR_DIA = 200;

export function hashIp(ip) {
  return createHash("sha256")
    .update(`ia|${process.env.SESSION_SECRET || ""}|${ip}`)
    .digest("hex");
}

export async function reservarMensajeIA(ipHash) {
  const [ip] = await sql`
    INSERT INTO public.asistente_ia_limites_ip AS l
      (ip_hash, mensajes, ventana_inicio, actualizado_en)
    VALUES (${ipHash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO UPDATE SET
      mensajes = CASE WHEN l.ventana_inicio <= NOW() - INTERVAL '1 hour'
        THEN 1 ELSE l.mensajes + 1 END,
      ventana_inicio = CASE WHEN l.ventana_inicio <= NOW() - INTERVAL '1 hour'
        THEN NOW() ELSE l.ventana_inicio END,
      actualizado_en = NOW()
    RETURNING mensajes
  `;
  if (Number(ip.mensajes) > POR_HORA) return { ok: false, motivo: "ip" };

  const [dia] = await sql`
    INSERT INTO public.asistente_ia_limite_diario AS d
      (dia, llamadas, actualizado_en)
    VALUES ((NOW() AT TIME ZONE 'America/La_Paz')::date, 1, NOW())
    ON CONFLICT (dia) DO UPDATE SET
      llamadas = d.llamadas + 1,
      actualizado_en = NOW()
    RETURNING llamadas
  `;
  if (Number(dia.llamadas) > POR_DIA) return { ok: false, motivo: "dia" };

  return { ok: true };
}
