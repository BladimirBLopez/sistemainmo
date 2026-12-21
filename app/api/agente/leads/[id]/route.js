import { rutasPanel } from "@/lib/panel/actor";
import { verLead, editarLead } from "@/lib/panel/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { GET: verLead, PUT: editarLead });

export const GET = rutas.GET;
export const PUT = rutas.PUT;
