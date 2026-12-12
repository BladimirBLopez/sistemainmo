// Publica en la página de Facebook y en Instagram con la Graph API.
// Variables en Vercel: META_PAGE_TOKEN, META_PAGE_ID, META_IG_USER_ID
// (opcional META_API_VERSION, por defecto v26.0).
const VERSION = process.env.META_API_VERSION || "v26.0";
const BASE = "https://graph.facebook.com/" + VERSION;

function config() {
  const token = process.env.META_PAGE_TOKEN;
  const pagina = process.env.META_PAGE_ID;
  const ig = process.env.META_IG_USER_ID;
  if (!token || !pagina || !ig) throw new Error("Falta configurar Meta en Vercel");
  return { token, pagina, ig };
}

async function llamar(ruta, params = {}, metodo = "POST") {
  const { token } = config();
  const cuerpo = new URLSearchParams({ ...params, access_token: token });
  const r = metodo === "GET"
    ? await fetch(BASE + "/" + ruta + "?" + cuerpo, { cache: "no-store" })
    : await fetch(BASE + "/" + ruta, { method: "POST", body: cuerpo, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = new Error(j.error?.error_user_msg || j.error?.message || "Meta respondió " + r.status);
    e.meta = j.error;
    throw e;
  }
  return j;
}

const esperar = ms => new Promise(r => setTimeout(r, ms));

async function facebook({ formato, imagenUrl, texto }) {
  const { pagina } = config();
  if (formato === "historia") {
    const foto = await llamar(pagina + "/photos", { url: imagenUrl, published: "false" });
    const h = await llamar(pagina + "/photo_stories", { photo_id: foto.id });
    return { id: h.post_id || foto.id, url: "https://www.facebook.com/" + pagina };
  }
  const r = await llamar(pagina + "/photos", { url: imagenUrl, caption: texto || "" });
  const postId = r.post_id || r.id;
  return { id: postId, url: "https://www.facebook.com/" + postId };
}

async function instagram({ formato, imagenUrl, texto }) {
  const { ig } = config();
  const params = formato === "historia"
    ? { image_url: imagenUrl, media_type: "STORIES" }
    : { image_url: imagenUrl, caption: String(texto || "").slice(0, 2200) };

  const contenedor = await llamar(ig + "/media", params);

  for (let i = 0; i < 10; i++) {
    const s = await llamar(contenedor.id, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED")
      throw new Error("Instagram no pudo procesar la imagen");
    await esperar(1500);
  }

  const p = await llamar(ig + "/media_publish", { creation_id: contenedor.id });
  let url = "https://www.instagram.com/";
  try {
    const m = await llamar(p.id, { fields: "permalink" }, "GET");
    if (m.permalink) url = m.permalink;
  } catch {}
  return { id: p.id, url };
}

// plataforma: "facebook" | "instagram"; formato: "post" | "historia"
export async function publicarEnMeta({ plataforma, formato, imagenUrl, texto }) {
  if (!imagenUrl) throw new Error("Falta la imagen");
  if (plataforma === "facebook") return facebook({ formato, imagenUrl, texto });
  if (plataforma === "instagram") return instagram({ formato, imagenUrl, texto });
  throw new Error("Plataforma no soportada");
}
