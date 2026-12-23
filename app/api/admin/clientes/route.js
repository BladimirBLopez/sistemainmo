import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminCambio } from "@/lib/api-admin";
import { validarCliente } from "@/lib/validacion-cliente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos } = await leerAdminCambio(request);
  if (respuesta) return respuesta;

  // confirmar_duplicado no es parte de la ficha: se lee aparte.
  const validacion = validarCliente.safeParse(datos);
  if (!validacion.success) {
    return NextResponse.json(
      { error: "Revisa los datos del contacto", campo: validacion.error.issues[0]?.path?.[0] },
      { status: 400 }
    );
  }
  const p = validacion.data;

  try {
    const documento = p.numero_documento
      ? p.numero_documento.replace(/\s/g, "").toUpperCase()
      : null;

    if (documento) {
      const mismoDoc = await sql`
        SELECT nombre_completo
        FROM public.clientes
        WHERE upper(regexp_replace(coalesce(numero_documento, ''), '[[:space:]]', '', 'g')) = ${documento}::text
        LIMIT 1
      `;

      if (mismoDoc.length > 0) {
        return NextResponse.json(
          {
            error: "Ya existe un cliente con este documento: " + mismoDoc[0].nombre_completo + ". No se puede registrar dos veces; busca ese cliente en la lista."
          },
          { status: 409 }
        );
      }
    }

    if (datos.confirmar_duplicado !== true) {
      const digitosTel = p.telefono.replace(/\D/g, "");

      const mismoTel = await sql`
        SELECT nombre_completo
        FROM public.clientes
        WHERE regexp_replace(telefono, '[^0-9]', '', 'g') = ${digitosTel}
        LIMIT 1
      `;

      if (mismoTel.length > 0) {
        return NextResponse.json(
          {
            error: "Este telefono ya lo tiene " + mismoTel[0].nombre_completo + ". A veces un numero pasa a otra persona. Si es otra, toca Guardar otra vez.",
            duplicado: true
          },
          { status: 409 }
        );
      }
    }

    const [cliente] = await sql`
      INSERT INTO public.clientes (
        nombre_completo, telefono, telefono_secundario,
        email, tipo_documento, numero_documento,
        departamento, ciudad, zona,
        direccion, notas, estado
      )
      VALUES (
        ${p.nombre_completo},
        ${p.telefono},
        ${p.telefono_secundario},
        ${p.email},
        ${p.tipo_documento},
        ${p.numero_documento},
        ${p.departamento},
        ${p.ciudad},
        ${p.zona},
        ${p.direccion},
        ${p.notas},
        ${p.estado}
      )
      RETURNING id
    `;

    return NextResponse.json(
      {
        ok: true,
        id: String(cliente.id),
        mensaje: "Cliente registrado correctamente"
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "No se pudo registrar el cliente" },
      { status: 503 }
    );
  }
}
