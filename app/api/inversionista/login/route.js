import { procesarLoginPortal } from "@/lib/auth-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return procesarLoginPortal(request, "inversionista");
}
