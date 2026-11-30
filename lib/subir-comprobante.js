import { cloudinary } from "@/lib/cloudinary";

const error = (mensaje, status) =>
  Object.assign(new Error(mensaje), { status });

export async function subirComprobante(file) {
  if (!file || typeof file.arrayBuffer !== "function"
      || file.size < 1 || file.size > 3 * 1024 * 1024) {
    throw error("Imagen inválida o mayor a 3 MB", 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const tipo = file.type;
  const jpg = buffer.subarray(0, 3).toString("hex") === "ffd8ff";
  const png = buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  const webp = buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP";

  if (!((jpg && tipo === "image/jpeg") ||
        (png && tipo === "image/png") ||
        (webp && tipo === "image/webp"))) {
    throw error("Formato de imagen no permitido", 400);
  }

  try {
    const r = await cloudinary.uploader.upload(
      `data:${tipo};base64,${buffer.toString("base64")}`,
      {
        folder: "sistemainmo/comprobantes",
        resource_type: "image",
        allowed_formats: ["jpg", "png", "webp"]
      }
    );
    return { secure_url: r.secure_url, public_id: r.public_id };
  } catch {
    throw error("No se pudo subir la imagen", 502);
  }
}

export async function borrarComprobante(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch {}
}
