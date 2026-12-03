import { sql } from "@/lib/db";

export async function avisar(destino, tipo, texto, leadId = null) {
  try {
    await sql`
      INSERT INTO public.notificaciones (destino, tipo, texto, lead_id)
      VALUES (${destino}, ${tipo}, ${String(texto).slice(0, 300)}, ${leadId})
    `;
  } catch (e) {
    console.error("avisar:", e);
  }
}
