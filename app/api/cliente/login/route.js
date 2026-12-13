import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";
import { SignJWT } from "jose";

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const COOKIE = "sistemainmo_cliente_session";

export async function POST(req) {
  const { numero_documento, telefono } = await req.json();
  if (!numero_documento?.trim() || !telefono?.trim())
    return R.json({ error: "Documento y teléfono requeridos" }, { status: 400 });

  const [cliente] = await sql`
    SELECT id, nombre_completo, email, telefono, numero_documento, estado
    FROM public.clientes
    WHERE REPLACE(numero_documento, ' ', '') = REPLACE(${numero_documento.trim()}, ' ', '')
      AND REPLACE(telefono, ' ', '') = REPLACE(${telefono.trim()}, ' ', '')
      AND estado = 'activo'
    LIMIT 1`;

  if (!cliente)
    return R.json({ error: "No se encontró una cuenta con esos datos" }, { status: 401 });

  const token = await new SignJWT({ clienteId: Number(cliente.id), nombre: cliente.nombre_completo })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(SECRET);

  const res = R.json({ ok: true, nombre: cliente.nombre_completo });
  res.cookies.set(COOKIE, token, {
    httpOnly: true, secure: true, sameSite: "lax",
    path: "/", maxAge: 60 * 60 * 24 * 30
  });
  return res;
}
