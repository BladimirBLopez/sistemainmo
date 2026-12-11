import { conAgente } from "@/lib/marketing/acceso";
import { cambiarFoto } from "@/lib/fotos-propiedad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El agente puede clasificar y ordenar, pero no eliminar.
export const PATCH = conAgente(cambiarFoto);
