import { verificarSesion } from "@/lib/auth-admin";
import { COOKIE_NAME } from "@/lib/auth";
import { sql } from "@/lib/db";
import { procesarSubidaFoto } from "@/lib/fotos/subida";

export const runtime = "nodejs";

export function POST(request) {
  return procesarSubidaFoto(request, {
    identificar: async req =>
      (await verificarSesion(req.cookies.get(COOKIE_NAME)?.value ?? null)) || null,
    puedeSubir: async (_admin, propiedadId) => {
      const [p] = await sql`
        SELECT 1 FROM public.propiedades WHERE id = ${propiedadId}
      `;
      return Boolean(p);
    }
  });
}
