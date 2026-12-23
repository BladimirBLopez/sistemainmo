import { sql } from "@/lib/db";
import { error, responder, rutasPanel } from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";
import { validarGasto, validarId } from "@/lib/validacion-obra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Gastos de obra junto con lo que necesita el formulario
// (proyectos, etapas y proveedores activos).
async function listar() {
  try {
    const [gastos, proyectos, etapas, proveedores] = await Promise.all([
      sql`
        SELECT g.id::text AS id, g.proyecto_id::text AS proyecto_id,
          g.etapa_id::text AS etapa_id, g.proveedor_id::text AS proveedor_id,
          g.fecha::text AS fecha, g.categoria, g.concepto,
          g.monto::text AS monto, g.moneda, g.comprobante_url,
          p.nombre AS proyecto_nombre, pv.nombre AS proveedor_nombre
        FROM public.proyecto_gastos g
        LEFT JOIN public.proyectos p ON p.id = g.proyecto_id
        LEFT JOIN public.proveedores pv ON pv.id = g.proveedor_id
        ORDER BY g.fecha DESC, g.id DESC
        LIMIT 500
      `,
      sql`
        SELECT id::text AS id, nombre FROM public.proyectos
        WHERE estado NOT IN ('cancelado')
        ORDER BY nombre
      `,
      sql`
        SELECT id::text AS id, proyecto_id::text AS proyecto_id, nombre
        FROM public.proyecto_etapas
        ORDER BY proyecto_id, orden, id
      `,
      sql`
        SELECT id::text AS id, nombre FROM public.proveedores
        WHERE estado = 'activo'
        ORDER BY nombre
      `
    ]);

    return responder({ gastos, proyectos, etapas, proveedores });
  } catch (e) {
    console.error("Gastos de obra:", e?.code);
    return error("No se pudieron cargar los gastos", 503);
  }
}

async function registrar(actor, request) {
  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return respuesta;

  const v = validarGasto.safeParse(datos);
  if (!v.success) {
    return responder({ error: "Revisa los datos del gasto", campo: v.error.issues[0]?.path?.[0] }, 400);
  }

  const g = v.data;

  try {
    // La etapa debe ser del mismo proyecto.
    const [gasto] = await sql`
      INSERT INTO public.proyecto_gastos (
        proyecto_id, etapa_id, proveedor_id, fecha, categoria,
        concepto, monto, moneda, comprobante_url
      )
      SELECT p.id, e.id, ${g.proveedor_id}::bigint, ${g.fecha}::date, ${g.categoria},
        ${g.concepto}, ${g.monto}, ${g.moneda}, ${g.comprobante_url}
      FROM public.proyectos p
      LEFT JOIN public.proyecto_etapas e
        ON e.id = ${g.etapa_id}::bigint AND e.proyecto_id = p.id
      WHERE p.id = ${g.proyecto_id}::bigint
        AND (${g.etapa_id}::bigint IS NULL OR e.id IS NOT NULL)
      RETURNING id::text AS id
    `;

    if (!gasto) return error("Proyecto o etapa no encontrados", 404);

    return responder({ ok: true, id: gasto.id, mensaje: "Gasto registrado" }, 201);
  } catch (e) {
    console.error("Registrar gasto:", e?.code);
    return error(e?.code === "23503" ? "Proveedor no encontrado" : "No se pudo registrar el gasto", e?.code === "23503" ? 404 : 503);
  }
}

async function eliminar(actor, request) {
  const { datos, respuesta } = await leerCambio(request, 1024);
  if (respuesta) return respuesta;

  const v = validarId.safeParse(datos);
  if (!v.success) return error("ID inválido");

  try {
    const [borrado] = await sql`
      DELETE FROM public.proyecto_gastos
      WHERE id = ${v.data.id}::bigint
      RETURNING id
    `;

    return borrado
      ? responder({ ok: true })
      : error("Gasto no encontrado", 404);
  } catch (e) {
    console.error("Eliminar gasto:", e?.code);
    return error("No se pudo eliminar el gasto", 503);
  }
}

const rutas = rutasPanel("admin", { GET: listar, POST: registrar, DELETE: eliminar });

export const GET = rutas.GET;
export const POST = rutas.POST;
export const DELETE = rutas.DELETE;
