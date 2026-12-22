import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

export { cloudinary };

const MAX_IMAGEN = 3 * 1024 * 1024;

const errorConEstado = (mensaje, status) =>
  Object.assign(new Error(mensaje), { status });

// Sube una imagen JPG, PNG o WEBP (hasta 3 MB) a sistemainmo/<carpeta>.
// Revisa los primeros bytes: no basta con el tipo que dice el navegador.
export async function subirImagen(file, carpeta = "propiedades") {
  if (!file || typeof file.arrayBuffer !== "function"
      || file.size < 1 || file.size > MAX_IMAGEN) {
    throw errorConEstado("Imagen inválida o mayor a 3 MB", 400);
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
    throw errorConEstado("Formato de imagen no permitido", 400);
  }

  try {
    const r = await cloudinary.uploader.upload(
      `data:${tipo};base64,${buffer.toString("base64")}`,
      {
        folder: `sistemainmo/${carpeta}`,
        resource_type: "image",
        allowed_formats: ["jpg", "png", "webp"]
      }
    );
    return { secure_url: r.secure_url, public_id: r.public_id };
  } catch {
    throw errorConEstado("No se pudo subir la imagen", 502);
  }
}

export async function borrarImagen(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (e) {
    console.error("cloudinary: no se pudo borrar", publicId, e?.message);
  }
}

// PDF privado (contratos): solo se descarga con enlace firmado.
export function subirPdfPrivado(buffer, publicId) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { resource_type: "raw", type: "authenticated", public_id: publicId, overwrite: false },
        (e, r) => (e ? reject(e) : resolve({ secure_url: r.secure_url, public_id: r.public_id }))
      )
      .end(buffer);
  });
}

export async function borrarPdfPrivado(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "raw", type: "authenticated" });
  } catch {}
}
