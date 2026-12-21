import { rutasPanel } from "@/lib/panel/actor";
import { verPropiedad, guardarPropiedad } from "@/lib/panel/propiedades";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { GET: verPropiedad, PUT: guardarPropiedad });

export const GET = rutas.GET;
export const PUT = rutas.PUT;
