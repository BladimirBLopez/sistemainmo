import { sql } from "@/lib/db";

// Marca como vencidas las reservas activas cuya fecha ya pasó (hora de Bolivia)
// y devuelve a "disponible" las propiedades que quedaron sin reserva activa.
export async function liberarReservasVencidas() {
  await sql.transaction([
    sql`
      UPDATE public.reservas SET
        estado = 'vencida', actualizado_en = NOW()
      WHERE estado = 'activa'
        AND vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date`,
    sql`
      UPDATE public.propiedades SET
        estado_comercial = 'disponible', actualizado_en = NOW()
      WHERE estado_comercial = 'reservada'
        AND NOT EXISTS (
          SELECT 1 FROM public.reservas r
          WHERE r.propiedad_id = propiedades.id AND r.estado = 'activa')
        AND EXISTS (
          SELECT 1 FROM public.reservas r
          WHERE r.propiedad_id = propiedades.id AND r.estado = 'vencida')`
  ]);
}
