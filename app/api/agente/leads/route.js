import { rutasPanel } from "@/lib/panel/actor";
import { listarLeads, crearLead } from "@/lib/panel/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { GET: listarLeads, POST: crearLead });

export const GET = rutas.GET;
export const POST = rutas.POST;
