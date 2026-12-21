import { error, idValido, rutasPanel } from "@/lib/panel/actor";
import { verPropiedad, guardarPropiedad } from "@/lib/panel/propiedades";
import { eliminarPropiedad } from "@/lib/eliminar-propiedad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Eliminar: solo el administrador.
async function borrar(actor, request, { params }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return error("Origen no permitido", 403);
  }

  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  return eliminarPropiedad(id);
}

const rutas = rutasPanel("admin", {
  GET: verPropiedad,
  PUT: guardarPropiedad,
  DELETE: borrar
});

export const GET = rutas.GET;
export const PUT = rutas.PUT;
export const DELETE = rutas.DELETE;
