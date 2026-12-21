import { rutasPanel } from "@/lib/panel/actor";
import { buscarUbicaciones } from "@/lib/panel/ubicaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { GET: buscarUbicaciones });

export const GET = rutas.GET;
