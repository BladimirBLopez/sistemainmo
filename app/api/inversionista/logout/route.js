import { procesarLogoutPortal } from "@/lib/auth-portal";

export const runtime = "nodejs";

export async function POST(request) {
  return procesarLogoutPortal(request, "inversionista");
}
