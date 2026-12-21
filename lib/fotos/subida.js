import { NextResponse } from "next/server";
import { CLAVES_AMBIENTE } from "@/lib/ambientes-fotos";
import { cloudinary } from "@/lib/cloudinary";
import { sql } from "@/lib/db";
import { reordenarPorAmbiente } from "@/lib/fotos/reordenar";
import { subirImagen } from "@/lib/subir-imagen";

// Subida de una foto de propiedad, comun a admin, agente
// y propietario. Cada ruta solo dice quien es y si puede
// subir a esa propiedad.
//   identificar(request) -> quien sube, o null (401)
//   puedeSubir(quien, propiedadId) -> true/false (404)

const MAX_BYTES = 4 * 1024 * 1024;

const responder = (status, datos) =>
  NextResponse.json(datos, { status });

async function borrarImagenHuerfana(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("subida foto: no se pudo borrar en Cloudinary", publicId, error?.message);
  }
}

async function leerFormulario(request) {
  const lector = request.body?.getReader();

  if (!lector) return null;

  const partes = [];
  let total = 0;

  while (true) {
    const { done, value } = await lector.read();
    if (done) break;

    total += value.byteLength;

    if (total > MAX_BYTES) {
      await lector.cancel().catch(() => {});
      return "grande";
    }

    partes.push(Buffer.from(value));
  }

  return new Request(request.url, {
    method: "POST",
    headers: { "content-type": request.headers.get("content-type") },
    body: Buffer.concat(partes)
  }).formData();
}

export async function procesarSubidaFoto(request, { identificar, puedeSubir }) {
  try {
    const quien = await identificar(request);

    if (!quien) return responder(401, { error: "No autorizado" });

    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return responder(403, { error: "Origen no permitido" });
    }

    if (!(request.headers.get("content-type") || "").startsWith("multipart/form-data;")) {
      return responder(415, { error: "Se requiere formulario de imagen" });
    }

    const tamano = Number(request.headers.get("content-length") || 0);

    if (Number.isFinite(tamano) && tamano > MAX_BYTES) {
      return responder(413, { error: "Solicitud demasiado grande" });
    }

    const form = await leerFormulario(request);

    if (form === "grande") return responder(413, { error: "Solicitud demasiado grande" });
    if (!form) return responder(400, { error: "Imagen requerida" });

    const imagen = form.get("imagen");
    const propiedadId = form.get("propiedad_id");
    const ambienteRaw = form.get("ambiente");
    const ambiente = typeof ambienteRaw === "string" && CLAVES_AMBIENTE.includes(ambienteRaw)
      ? ambienteRaw
      : "otros";

    if (!imagen || typeof imagen.arrayBuffer !== "function") {
      return responder(400, { error: "Imagen requerida" });
    }

    if (typeof propiedadId !== "string" || !/^[1-9]\d{0,18}$/.test(propiedadId)) {
      return responder(400, { error: "Propiedad inválida" });
    }

    if (!(await puedeSubir(quien, propiedadId))) {
      return responder(404, { error: "Propiedad no encontrada o sin permiso" });
    }

    const resultado = await subirImagen(imagen);

    try {
      const [, fotosGuardadas] = await sql.transaction([
        sql`
          SELECT id FROM public.propiedades
          WHERE id = ${propiedadId}
          FOR UPDATE
        `,
        sql`
          INSERT INTO public.propiedad_imagenes (
            propiedad_id, secure_url, public_id, es_portada, ambiente, orden
          )
          VALUES (
            ${propiedadId},
            ${resultado.secure_url},
            ${resultado.public_id},
            NOT EXISTS (
              SELECT 1 FROM public.propiedad_imagenes
              WHERE propiedad_id = ${propiedadId}
            ),
            ${ambiente},
            (SELECT COALESCE(MAX(orden), -1) + 1
               FROM public.propiedad_imagenes
              WHERE propiedad_id = ${propiedadId})
          )
          RETURNING id
        `
      ]);

      const [foto] = fotosGuardadas;

      if (!foto) throw new Error("Fotografia no registrada");

      await reordenarPorAmbiente(propiedadId)
        .catch(e => console.error("reordenar fotos:", e?.message));

      return responder(200, {
        ok: true,
        imagen_id: String(foto.id),
        ...resultado
      });
    } catch {
      await borrarImagenHuerfana(resultado.public_id);
      return responder(503, { error: "No se pudo guardar la fotografía" });
    }
  } catch (error) {
    const invalida = error instanceof Error && [
      "Imagen invalida o mayor a 3 MB",
      "Formato de imagen no permitido"
    ].includes(error.message);

    return responder(invalida ? 400 : 502, {
      error: invalida ? error.message : "No se pudo subir la imagen"
    });
  }
}
