import { conAgente } from "@/lib/marketing/acceso";
import { responderFicha } from "@/lib/marketing/ficha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = conAgente(responderFicha);
