import "server-only";

import {
  validarEmailUsuario
} from "@/lib/validacion-usuario";

const API_CORREO =
  "https://api.resend.com/emails";

const TIEMPO_MAXIMO_MS = 10000;
const MAX_RESPUESTA_BYTES = 16384;

const MAX_ASUNTO = 200;
const MAX_TEXTO = 100000;
const MAX_HTML = 200000;

const IDEMPOTENCIA_RE =
  /^[A-Za-z0-9:_-]{1,128}$/;

const CONTROL_RE =
  /[\u0000-\u001f\u007f]/u;

function correoValido(valor) {
  const resultado =
    validarEmailUsuario.safeParse(valor);

  return resultado.success
    ? resultado.data
    : null;
}

function obtenerConfiguracionCorreo() {
  const apiKey =
    process.env.RESEND_API_KEY?.trim();

  const remitente =
    correoValido(process.env.EMAIL_FROM);

  const respuestaOriginal =
    process.env.EMAIL_REPLY_TO?.trim();

  const respuesta = respuestaOriginal
    ? correoValido(respuestaOriginal)
    : null;

  if (
    !apiKey ||
    !/^re_[A-Za-z0-9_-]+$/.test(apiKey) ||
    !remitente ||
    (respuestaOriginal && !respuesta)
  ) {
    return null;
  }

  return {
    apiKey,
    remitente,
    respuesta
  };
}

// Comprueba la configuracion sin revelar secretos.
// No certifica conectividad ni autorizacion del proveedor.

export function correoHabilitado() {
  return (
    typeof window === "undefined" &&
    obtenerConfiguracionCorreo() !== null
  );
}

function contenidoValido(valor, maximo) {
  return typeof valor === "string" &&
    valor.trim().length > 0 &&
    Buffer.byteLength(valor, "utf8") <= maximo &&
    !valor.includes("\u0000");
}

function prepararCorreo(datos) {
  if (
    !datos ||
    typeof datos !== "object" ||
    Array.isArray(datos)
  ) {
    return null;
  }

  const campos = [
    "destinatario",
    "asunto",
    "texto",
    "html",
    "idempotencia"
  ];

  if (
    Object.keys(datos).length !== campos.length ||
    !campos.every(
      campo => Object.hasOwn(datos, campo)
    )
  ) {
    return null;
  }

  const destinatario =
    correoValido(datos.destinatario);

  if (
    !destinatario ||
    !contenidoValido(datos.asunto, MAX_ASUNTO) ||
    CONTROL_RE.test(datos.asunto) ||
    !contenidoValido(datos.texto, MAX_TEXTO) ||
    !contenidoValido(datos.html, MAX_HTML) ||
    typeof datos.idempotencia !== "string" ||
    !IDEMPOTENCIA_RE.test(datos.idempotencia)
  ) {
    return null;
  }

  return {
    destinatario,
    asunto: datos.asunto.trim(),
    texto: datos.texto,
    html: datos.html,
    idempotencia: datos.idempotencia
  };
}

// La limpieza del cuerpo no debe alterar
// la clasificacion HTTP ya recibida.

function cancelarCuerpo(cuerpo) {
  try {
    Promise.resolve(
      cuerpo?.cancel()
    ).catch(() => {});
  } catch {
    // Cancelacion de mejor esfuerzo.
  }
}

// Lectura limitada del cuerpo real.
// No depende del encabezado Content-Length.

async function leerRespuestaCorreo(respuesta) {
  if (!respuesta.body) {
    return null;
  }

  const longitud =
    respuesta.headers?.get("content-length");

  if (
    longitud &&
    /^[0-9]+$/.test(longitud) &&
    Number(longitud) > MAX_RESPUESTA_BYTES
  ) {
    cancelarCuerpo(respuesta.body);
    return null;
  }

  const lector = respuesta.body.getReader();

  const contenido =
    new Uint8Array(MAX_RESPUESTA_BYTES);

  let total = 0;
  let completado = false;

  try {
    while (true) {
      const { done, value } =
        await lector.read();

      if (done) {
        completado = true;
        break;
      }

      if (
        !(value instanceof Uint8Array) ||
        value.byteLength >
          MAX_RESPUESTA_BYTES - total
      ) {
        return null;
      }

      contenido.set(value, total);
      total += value.byteLength;
    }

    if (total === 0) {
      return null;
    }

    const texto = new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(
      contenido.subarray(0, total)
    );

    return JSON.parse(texto);
  } finally {
    if (!completado) {
      cancelarCuerpo(lector);
    }

    lector.releaseLock();
  }
}

// Motor interno, exclusivo del servidor.
// Nunca devuelve respuestas crudas del proveedor.
// No registra credenciales ni contenido del correo.

export async function enviarCorreo(datos) {
  if (typeof window !== "undefined") {
    return { estado: "no_disponible" };
  }

  const preparado = prepararCorreo(datos);

  if (!preparado) {
    return { estado: "datos_invalidos" };
  }

  const configuracion =
    obtenerConfiguracionCorreo();

  if (!configuracion) {
    return { estado: "no_configurado" };
  }

  const cuerpo = {
    from: configuracion.remitente,
    to: [preparado.destinatario],
    subject: preparado.asunto,
    text: preparado.texto,
    html: preparado.html
  };

  if (configuracion.respuesta) {
    cuerpo.reply_to =
      configuracion.respuesta;
  }

  try {
    const respuesta = await fetch(API_CORREO, {
      method: "POST",
      headers: {
        Authorization:
          "Bearer " + configuracion.apiKey,
        "Content-Type": "application/json",
        "Idempotency-Key":
          preparado.idempotencia
      },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(
        TIEMPO_MAXIMO_MS
      ),
      redirect: "error",
      cache: "no-store"
    });

    if (!respuesta.ok) {
      const codigo = respuesta.status;

      cancelarCuerpo(respuesta.body);

      if (codigo === 429) {
        return { estado: "limite_proveedor" };
      }

      if (codigo >= 500) {
        return { estado: "proveedor_no_disponible" };
      }

      if (codigo === 409) {
        return { estado: "conflicto_idempotencia" };
      }

      return { estado: "envio_rechazado" };
    }

    const resultado =
      await leerRespuestaCorreo(respuesta);

    if (
      !resultado ||
      typeof resultado.id !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(
        resultado.id
      )
    ) {
      return { estado: "resultado_incierto" };
    }

    return {
      estado: "aceptado_proveedor",
      id: resultado.id
    };
  } catch {
    // Una interrupcion no garantiza que el
    // proveedor haya descartado el mensaje.
    return { estado: "resultado_incierto" };
  }
}
