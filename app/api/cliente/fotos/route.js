import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { resolverPerfilComercial } from "@/lib/autorizacion-usuario";
import { puedeSubirFotoPropietario } from "@/lib/captacion";
import { procesarSubidaFoto } from "@/lib/fotos/subida";

export const runtime = "nodejs";

// Fotos que sube el dueno mientras su propiedad esta en revision.
export function POST(request) {
  return procesarSubidaFoto(request, {
    identificar: req => resolverPerfilComercial(
      req.cookies.get(USUARIO_COOKIE_NAME)?.value,
      "cliente"
    ),
    puedeSubir: puedeSubirFotoPropietario
  });
}
