import { conAgente } from "@/lib/marketing/acceso";
import { responderCopys } from "@/lib/marketing/copys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = conAgente(responderCopys);
