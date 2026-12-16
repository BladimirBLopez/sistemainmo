import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "sistemainmo_google_oauth";

export async function GET(request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.redirect(new URL("/agente/login?error=google", request.url));
  }

  const state = randomBytes(24).toString("base64url");
  const nonce = randomBytes(24).toString("base64url");
  const verificador = randomBytes(48).toString("base64url");
  const desafio = createHash("sha256").update(verificador).digest("base64url");

  const destino = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  destino.searchParams.set("client_id", clientId);
  destino.searchParams.set(
    "redirect_uri",
    new URL("/api/auth/google/callback", request.url).toString()
  );
  destino.searchParams.set("response_type", "code");
  destino.searchParams.set("scope", "openid email");
  destino.searchParams.set("state", state);
  destino.searchParams.set("nonce", nonce);
  destino.searchParams.set("code_challenge", desafio);
  destino.searchParams.set("code_challenge_method", "S256");
  destino.searchParams.set("prompt", "select_account");

  const respuesta = NextResponse.redirect(destino);
  respuesta.cookies.set(COOKIE, state + "." + nonce + "." + verificador, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600
  });
  return respuesta;
}
// fin google-inicio
