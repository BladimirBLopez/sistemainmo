import { rutasPanel } from "@/lib/panel/actor";
import { crearActividad } from "@/lib/panel/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { POST: crearActividad });

export const POST = rutas.POST;
