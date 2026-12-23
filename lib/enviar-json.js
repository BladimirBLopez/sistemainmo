// Envía un JSON a la API del sistema. Devuelve lo que responde el
// servidor; si falla, lanza un Error con su mensaje (o con el
// mensaje dado, si la respuesta no trae uno).
export async function enviarJson(url, datos, { metodo = "POST", error = "No se pudo guardar" } = {}) {
  const respuesta = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos)
  });

  const cuerpo = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) throw new Error(cuerpo.error || error);

  return cuerpo;
}
