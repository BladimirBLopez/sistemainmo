import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";
import { SignJWT } from "jose";

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const COOKIE = "sistemainmo_inversionista_session";

export async function POST(req) {
  const { documento, telefono } = await req.json();
  if (!documento?.trim() || !telefono?.trim())
    return R.json({ error: "Documento y teléfono requeridos" }, { status: 400 });

  const [inv] = await sql`
    SELECT id, nombre, email, telefono, documento, estado
    FROM public.inversionistas
    WHERE REPLACE(documento, ' ', '') = REPLACE(${documento.trim()}, ' ', '')
      AND REPLACE(telefono, ' ', '') = REPLACE(${telefono.trim()}, ' ', '')
      AND estado = 'activo'
    LIMIT 1`;

  if (!inv)
    return R.json({ error: "No se encontró una cuenta con esos datos" }, { status: 401 });

  const token = await new SignJWT({ inversionistaId: Number(inv.id), nombre: inv.nombre })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(SECRET);

  const res = R.json({ ok: true, nombre: inv.nombre });
  res.cookies.set(COOKIE, token, {
    httpOnly: true, secure: true, sameSite: "lax",
    path: "/", maxAge: 60 * 60 * 24 * 30
  });
  return res;
}
