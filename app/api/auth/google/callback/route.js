import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { sql } from "@/lib/db";
import { obtenerIpHash } from "@/lib/login-ip";
import { reservarIntentoAgente } from "@/lib/agente-login-limite";
import {
  AGENTE_COOKIE_NAME,
  AGENTE_COOKIE_OPTIONS,
  crearSesionAgente
} from "@/lib/auth-agente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "sistemainmo_google_oauth";
const CLAVES = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

function igual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request) {
  const volver = codigo => {
    const r = NextResponse.redirect(
      new URL("/agente/login?error=" + codigo, request.url)
    );
    r.cookies.set(COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    return r;
  };

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const secreto = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !secreto) return volver("google");

    if (!(await reservarIntentoAgente(obtenerIpHash(request), 20))) {
      return volver("intentos");
    }

    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const guardado = (request.cookies.get(COOKIE)?.value || "").split(".");

    if (
      url.searchParams.get("error") || !code || !state ||
      guardado.length !== 3 || !igual(state, guardado[0])
    ) {
      return volver("google");
    }

    const nonce = guardado[1];
    const verificador = guardado[2];

    const intercambio = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: secreto,
        redirect_uri: new URL("/api/auth/google/callback", request.url).toString(),
        grant_type: "authorization_code",
        code_verifier: verificador
      }),
      cache: "no-store"
    });

    if (!intercambio.ok) return volver("google");

    const cuerpo = await intercambio.json();
    if (typeof cuerpo.id_token !== "string") return volver("google");

    const { payload } = await jwtVerify(cuerpo.id_token, CLAVES, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId
    });

    if (
      payload.nonce !== nonce ||
      payload.email_verified !== true ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string"
    ) {
      return volver("google");
    }

    const sub = payload.sub;
    const email = payload.email.trim().toLowerCase();

    let [agente] = await sql`
      SELECT id, estado, session_version, google_sub
      FROM public.agentes
      WHERE google_sub = ${sub}
      LIMIT 1
    `;

    if (!agente) {
      [agente] = await sql`
        SELECT id, estado, session_version, google_sub
        FROM public.agentes
        WHERE LOWER(email) = ${email}
        LIMIT 1
      `;

      if (agente && agente.google_sub) return volver("sinacceso");

      if (agente && agente.estado === "activo") {
        const ligado = await sql`
          UPDATE public.agentes
          SET google_sub = ${sub}
          WHERE id = ${agente.id} AND google_sub IS NULL
          RETURNING id
        `;
        if (ligado.length !== 1) return volver("google");
      }
    }

    if (!agente || agente.estado !== "activo") return volver("sinacceso");

    const token = await crearSesionAgente(agente.id, agente.session_version);
    const respuesta = NextResponse.redirect(new URL("/agente", request.url));
    respuesta.cookies.set(AGENTE_COOKIE_NAME, token, AGENTE_COOKIE_OPTIONS);
    respuesta.cookies.set(COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    return respuesta;
  } catch {
    return volver("google");
  }
}
// fin google-callback
