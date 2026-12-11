import { conAgente } from "@/lib/marketing/acceso";
import { responderTextos, responderGuardar } from "@/lib/marketing/publicaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = conAgente(responderTextos);
export const POST = conAgente(responderGuardar);
