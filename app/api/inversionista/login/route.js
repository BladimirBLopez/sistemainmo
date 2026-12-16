import { sql } from "@/lib/db";
import { procesarLoginPortal } from "@/lib/auth-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return procesarLoginPortal(request, "inversionista", async (documento, telefono) => {
    const [inv] = await sql`
      SELECT id, nombre
      FROM public.inversionistas
      WHERE REPLACE(documento, ' ', '') = REPLACE(${documento}::text, ' ', '')
        AND (
          REPLACE(telefono, ' ', '') = REPLACE(${telefono}::text, ' ', '')
          OR public.normalizar_telefono_bo(telefono) = public.normalizar_telefono_bo(${telefono}::text)
        )
        AND estado = 'activo'
      LIMIT 1`;
    return inv ? { id: String(inv.id), nombre: inv.nombre } : null;
  });
}
