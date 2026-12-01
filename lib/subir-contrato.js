import { cloudinary } from "@/lib/cloudinary";

export function subirContratoPdf(buffer, publicId) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { resource_type: "raw", type: "authenticated", public_id: publicId, overwrite: false },
        (e, r) => (e ? reject(e) : resolve({ secure_url: r.secure_url, public_id: r.public_id }))
      )
      .end(buffer);
  });
}

export async function borrarContratoPdf(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "raw", type: "authenticated" });
  } catch {}
}
