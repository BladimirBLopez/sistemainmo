import { rutasPanel } from "@/lib/panel/actor";
import { editarCliente } from "@/lib/panel/clientes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("agente", { PUT: editarCliente });

export const PUT = rutas.PUT;
