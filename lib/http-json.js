export async function leerJsonLimitado(request, limite = 65536) {
  const lector = request.body?.getReader();

  if (!lector) {
    return {
      ok: false,
      status: 400,
      error: "Solicitud vacia"
    };
  }

  const partes = [];
  let total = 0;

  while (true) {
    const { done, value } = await lector.read();

    if (done) break;

    total += value.byteLength;

    if (total > limite) {
      await lector.cancel().catch(() => {});

      return {
        ok: false,
        status: 413,
        error: "Solicitud demasiado grande"
      };
    }

    partes.push(Buffer.from(value));
  }

  try {
    return {
      ok: true,
      datos: JSON.parse(
        Buffer.concat(partes).toString("utf8")
      )
    };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Datos incorrectos"
    };
  }
}
