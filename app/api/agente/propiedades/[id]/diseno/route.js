import { conAgente } from "@/lib/marketing/acceso";
import { responderDiseno } from "@/lib/marketing/diseno";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = conAgente(responderDiseno);
