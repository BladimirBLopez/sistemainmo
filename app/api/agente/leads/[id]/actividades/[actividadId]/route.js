import { rutasPanel } from "@/lib/panel/actor";
import { cambiarEstadoActividad } from "@/lib/panel/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { PATCH: cambiarEstadoActividad });

export const PATCH = rutas.PATCH;
