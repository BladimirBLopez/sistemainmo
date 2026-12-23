import { NextResponse } from "next/server";

const MAX_JSON_BYTES = 65536;
const MAX_LECTURA_MS = 10000;

function fallo(status, error) {
  return { ok: false, status, error };
}

function cancelar(lector) {
  try {
    Promise.resolve(
      lector.cancel()
    ).catch(() => {});
  } catch {}
}

export async function leerJsonLimitado(
  request,
  limite = MAX_JSON_BYTES
) {
  if (
    !Number.isSafeInteger(limite) ||
    limite < 1 ||
    limite > MAX_JSON_BYTES
  ) {
    return fallo(500, "Solicitud no disponible");
  }

  let lector;
  let temporizador;
  let completado = false;
  let tiempoAgotado = false;

  try {
    if (!request?.body) {
      return fallo(400, "Solicitud vacia");
    }

    if (request.bodyUsed || request.body.locked) {
      return fallo(400, "Datos incorrectos");
    }

    lector = request.body.getReader();

    const longitud = request.headers?.get(
      "content-length"
    );

    if (longitud != null) {
      if (!/^\d+$/.test(longitud)) {
        return fallo(400, "Datos incorrectos");
      }

      if (Number(longitud) > limite) {
        return fallo(
          413,
          "Solicitud demasiado grande"
        );
      }
    }

    const buffer = new Uint8Array(limite);
    let total = 0;
    let fragmentos = 0;

    temporizador = setTimeout(() => {
      tiempoAgotado = true;
      cancelar(lector);
    }, MAX_LECTURA_MS);

    const inicio = performance.now();

    while (true) {
      if (
        tiempoAgotado ||
        performance.now() - inicio >= MAX_LECTURA_MS
      ) {
        return fallo(408, "Tiempo de lectura agotado");
      }

      const parte = await lector.read();

      if (
        tiempoAgotado ||
        parte === null ||
        performance.now() - inicio >= MAX_LECTURA_MS
      ) {
        return fallo(408, "Tiempo de lectura agotado");
      }

      if (parte.done) {
        completado = true;
        break;
      }

      const valor = parte.value;

      if (!(valor instanceof Uint8Array)) {
        return fallo(400, "Datos incorrectos");
      }

      if (valor.byteLength > limite - total) {
        return fallo(
          413,
          "Solicitud demasiado grande"
        );
      }

      buffer.set(valor, total);
      total += valor.byteLength;

      // Permite avanzar temporizadores incluso
      // ante flujos con muchos fragmentos pequenos.
      fragmentos++;

      if (
        valor.byteLength === 0 ||
        fragmentos % 256 === 0
      ) {
        await new Promise(resolve =>
          setTimeout(resolve, 0)
        );
      }
    }

    const texto = new TextDecoder(
      "utf-8",
      { fatal: true, ignoreBOM: true }
    ).decode(buffer.subarray(0, total));

    return {
      ok: true,
      datos: JSON.parse(texto)
    };
  } catch {
    if (tiempoAgotado) {
      return fallo(408, "Tiempo de lectura agotado");
    }

    return fallo(400, "Datos incorrectos");
  } finally {
    clearTimeout(temporizador);

    if (lector) {
      if (!completado) cancelar(lector);

      try {
        lector.releaseLock();
      } catch {}
    }
  }
}

// Lee el cuerpo JSON de un cambio (mismo origen, JSON, tamaño
// limitado y objeto). Devuelve { datos } o { respuesta } lista.
export async function leerCambio(request, limite = 16384) {
  const fallar = (error, status) => ({
    respuesta: NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } })
  });

  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return fallar("Origen no permitido", 403);
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return fallar("Se requiere JSON", 415);
  }

  const lectura = await leerJsonLimitado(request, limite);
  if (!lectura.ok) return fallar(lectura.error, lectura.status);

  const datos = lectura.datos;
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return fallar("Datos incorrectos", 400);
  }

  return { datos };
}
