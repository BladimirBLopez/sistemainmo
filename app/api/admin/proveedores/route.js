import { sql } from "@/lib/db";
import { error, responder, rutasPanel } from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";
import { validarProveedor } from "@/lib/validacion-obra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function listar() {
  try {
    return responder(await sql`
      SELECT id::text AS id, nombre, tipo, telefono, email, nit, notas, estado FROM public.proveedores ORDER BY nombre
    `);
  } catch (e) {
    console.error("Proveedores:", e?.code);
    return error("No se pudieron cargar los proveedores", 503);
  }
}

async function leerProveedor(request) {
  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return { respuesta };

  const v = validarProveedor.safeParse(datos);
  return v.success
    ? { p: v.data }
    : { respuesta: responder({ error: "Revisa los datos del proveedor", campo: v.error.issues[0]?.path?.[0] }, 400) };
}

async function registrar(actor, request) {
  const { p, respuesta } = await leerProveedor(request);
  if (respuesta) return respuesta;

  try {
    const [r] = await sql`
      INSERT INTO public.proveedores (nombre, tipo, telefono, email, nit, notas, estado)
      VALUES (${p.nombre}, ${p.tipo}, ${p.telefono}, ${p.email}, ${p.nit}, ${p.notas}, ${p.estado})
      RETURNING id::text AS id, nombre, tipo, telefono, email, nit, notas, estado
    `;
    return responder(r, 201);
  } catch (e) {
    console.error("Registrar proveedor:", e?.code);
    return error("No se pudo registrar el proveedor", 503);
  }
}

async function actualizar(actor, request) {
  const { p, respuesta } = await leerProveedor(request);
  if (respuesta) return respuesta;
  if (!p.id) return error("ID inválido");

  try {
    const [r] = await sql`
      UPDATE public.proveedores SET
        nombre = ${p.nombre}, tipo = ${p.tipo}, telefono = ${p.telefono},
        email = ${p.email}, nit = ${p.nit}, notas = ${p.notas},
        estado = ${p.estado}, actualizado_en = now()
      WHERE id = ${p.id}::bigint
      RETURNING id::text AS id, nombre, tipo, telefono, email, nit, notas, estado
    `;
    return r ? responder(r) : error("Proveedor no encontrado", 404);
  } catch (e) {
    console.error("Actualizar proveedor:", e?.code);
    return error("No se pudo actualizar el proveedor", 503);
  }
}

const rutas = rutasPanel("admin", { GET: listar, POST: registrar, PUT: actualizar });

export const GET = rutas.GET;
export const POST = rutas.POST;
export const PUT = rutas.PUT;
