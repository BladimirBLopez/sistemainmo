import { rutasPanel } from "@/lib/panel/actor";
import { editarCliente } from "@/lib/panel/clientes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const rutas = rutasPanel("admin", { PUT: editarCliente });

export const PUT = rutas.PUT;
