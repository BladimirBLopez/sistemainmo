import { sql } from "@/lib/db";
import { procesarLoginPortal } from "@/lib/auth-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return procesarLoginPortal(request, "cliente", async (documento, telefono) => {
    const [c] = await sql`
      SELECT id, nombre_completo
      FROM public.clientes
      WHERE REPLACE(numero_documento, ' ', '') = REPLACE(${documento}::text, ' ', '')
        AND (
          REPLACE(telefono, ' ', '') = REPLACE(${telefono}::text, ' ', '')
          OR public.normalizar_telefono_bo(telefono) = public.normalizar_telefono_bo(${telefono}::text)
        )
        AND estado = 'activo'
      LIMIT 1`;
    return c ? { id: String(c.id), nombre: c.nombre_completo } : null;
  });
}
