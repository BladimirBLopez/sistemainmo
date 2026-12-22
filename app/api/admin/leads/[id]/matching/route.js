import { rutasPanel } from "@/lib/panel/actor";
import { verCoincidencias } from "@/lib/panel/coincidencias";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = rutasPanel("admin", { GET: verCoincidencias }).GET;
