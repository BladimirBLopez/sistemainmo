// Reduce la foto en el celular antes de subirla (máx. 2000 px, JPEG 82%).
// Si algo falla, devuelve el archivo original sin tocar.
const MAX_LADO = 2000;
const CALIDAD = 0.82;

async function cargar(archivo) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(archivo, { imageOrientation: "from-image" });
    } catch {}
  }
  return await new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolver(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error("No se pudo leer la imagen")); };
    img.src = url;
  });
}

export async function comprimirFoto(archivo) {
  if (typeof document === "undefined" || !archivo) return archivo;
  try {
    const img = await cargar(archivo);
    const escala = Math.min(1, MAX_LADO / Math.max(img.width, img.height));
    const ancho = Math.round(img.width * escala);
    const alto = Math.round(img.height * escala);

    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);
    img.close?.();

    const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", CALIDAD));
    if (!blob) return archivo;
    if (escala === 1 && blob.size >= archivo.size) return archivo;

    const nombre = (archivo.name || "foto").replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], nombre, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return archivo;
  }
}
