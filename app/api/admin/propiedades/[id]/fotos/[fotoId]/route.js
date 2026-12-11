import { conAdmin } from "@/lib/marketing/acceso";
import { cambiarFoto, eliminarFoto } from "@/lib/fotos-propiedad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = conAdmin(cambiarFoto);
export const DELETE = conAdmin(eliminarFoto);
