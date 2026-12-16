import { obtenerSecretoSesion } from "@/lib/auth";
import { createHmac } from "node:crypto";

export function obtenerIpHash(request) {
  const ip = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]?.trim();

  if (!ip) {
    throw new Error("IP no disponible");
  }

  const secret = obtenerSecretoSesion();

  return createHmac("sha256", secret)
    .update(`login-ip:${ip}`)
    .digest("hex");
}

export function obtenerEmailHash(email) {
  const secret = obtenerSecretoSesion();

  return createHmac("sha256", secret)
    .update(`login-email:${email}`)
    .digest("hex");
}
