import "server-only";

import {
  ORIGEN_PUBLICO
} from "@/lib/origen-publico";

import {
  hashTokenUsuario,
  obtenerVigenciaTokenUsuario
} from "@/lib/tokens-usuario";

import {
  validarEmailUsuario
} from "@/lib/validacion-usuario";

// Rutas publicas reservadas para la futura integracion.
// Abrir el enlace no debe consumir el token.

const MODALIDADES = Object.freeze({
  verificar_email: Object.freeze({
    ruta: "/verificar-correo",
    asunto: "Verifica tu cuenta en SistemaInmo",
    titulo: "Verifica tu correo electrónico",
    mensaje:
      "Gracias por registrarte en SistemaInmo. " +
      "Confirma tu dirección de correo electrónico " +
      "para activar tu cuenta y establecer tu contraseña.",
    boton: "Verificar mi cuenta",
    aviso:
      "Si no solicitaste este registro, " +
      "puedes ignorar este mensaje."
  }),

  recuperar_password: Object.freeze({
    ruta: "/recuperar-contrasena",
    asunto: "Restablece tu contraseña de SistemaInmo",
    titulo: "Restablece tu contraseña",
    mensaje:
      "Hemos recibido una solicitud para " +
      "restablecer la contraseña de tu cuenta.",
    boton: "Restablecer contraseña",
    aviso:
      "Si no solicitaste este cambio, ignora " +
      "este mensaje. Tu contraseña permanecerá " +
      "sin cambios mientras no confirmes el cambio."
  })
});

function describirVigencia(segundos) {
  if (
    !Number.isSafeInteger(segundos) ||
    segundos <= 0
  ) {
    return null;
  }

  if (segundos % 3600 === 0) {
    const horas = segundos / 3600;

    return horas === 1
      ? "1 hora"
      : horas + " horas";
  }

  if (segundos % 60 === 0) {
    const minutos = segundos / 60;

    return minutos === 1
      ? "1 minuto"
      : minutos + " minutos";
  }

  return segundos === 1
    ? "1 segundo"
    : segundos + " segundos";
}

function escaparHtml(valor) {
  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function construirEnlace(modalidad, token) {
  const enlace = new URL(
    modalidad.ruta,
    ORIGEN_PUBLICO
  );

  if (
    enlace.origin !== ORIGEN_PUBLICO ||
    enlace.protocol !== "https:"
  ) {
    return null;
  }

  enlace.hash = new URLSearchParams({
    token
  }).toString();

  return enlace.toString();
}

function construirTexto(modalidad, enlace) {
  return [
    "SistemaInmo",
    "Plataforma inmobiliaria",
    "",
    modalidad.titulo,
    "",
    modalidad.mensaje,
    "",
    modalidad.boton + ":",
    enlace,
    "",
    "El token tiene una vigencia de " +
      modalidad.vigencia +
      " desde su emisión y solo puede utilizarse una vez.",
    "",
    modalidad.aviso,
    "",
    "SistemaInmo - Seguridad de cuentas"
  ].join("\n");
}

function construirHtml(modalidad, enlace) {
  const titulo = escaparHtml(modalidad.titulo);
  const mensaje = escaparHtml(modalidad.mensaje);
  const boton = escaparHtml(modalidad.boton);
  const vigencia = escaparHtml(modalidad.vigencia);
  const aviso = escaparHtml(modalidad.aviso);
  const url = escaparHtml(enlace);

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport"
    content="width=device-width, initial-scale=1">
  <title>${titulo}</title>
</head>
<body style="margin:0;padding:24px;background:#f1f5f9;
font-family:Arial,sans-serif;color:#243447;">
<table role="presentation" width="100%"
cellpadding="0" cellspacing="0"
style="max-width:600px;margin:auto;background:#ffffff;">
<tr>
<td style="background:#142b40;padding:28px;
text-align:center;color:#ffffff;">
<h1 style="margin:0;font-size:28px;">SistemaInmo</h1>
<p style="margin:8px 0 0;color:#cbd5e1;">
Plataforma inmobiliaria
</p>
</td>
</tr>
<tr>
<td style="padding:32px;">
<h2 style="font-size:24px;color:#142b40;">
${titulo}
</h2>
<p style="font-size:16px;line-height:1.6;">
${mensaje}
</p>
<table role="presentation" cellpadding="0"
cellspacing="0" style="margin:28px auto;">
<tr>
<td style="background:#142b40;border-radius:6px;">
<a href="${url}" rel="noreferrer noopener"
style="display:inline-block;padding:15px 24px;
color:#ffffff;text-decoration:none;font-weight:bold;">
${boton}
</a>
</td>
</tr>
</table>
<p style="font-size:14px;line-height:1.6;">
El token tiene una vigencia de <strong>${vigencia}</strong>
desde su emisión y solo puede utilizarse una vez.
</p>
<p style="font-size:13px;line-height:1.6;">
Si el botón no funciona, copia este enlace
en tu navegador:
</p>
<p style="font-size:12px;word-break:break-all;">
${url}
</p>
<hr style="border:0;border-top:1px solid #e2e8f0;">
<p style="font-size:13px;line-height:1.6;color:#475569;">
${aviso}
</p>
</td>
</tr>
<tr>
<td style="background:#f8fafc;padding:20px;
text-align:center;font-size:12px;color:#64748b;">
SistemaInmo - Seguridad de cuentas
</td>
</tr>
</table>
</body>
</html>`;
}

// Generador interno. No envia correos ni consume tokens.
// Su resultado contiene un enlace sensible.
// Nunca debe devolverse al navegador ni registrarse.

export function prepararCorreoUsuario(tipo, emision) {
  if (typeof window !== "undefined") {
    return null;
  }

  if (
    typeof tipo !== "string" ||
    !Object.hasOwn(MODALIDADES, tipo) ||
    !emision ||
    typeof emision !== "object" ||
    Array.isArray(emision)
  ) {
    return null;
  }

  const vigencia = describirVigencia(
    obtenerVigenciaTokenUsuario(tipo)
  );

  if (!vigencia) {
    return null;
  }

  const modalidad = {
    ...MODALIDADES[tipo],
    vigencia
  };

  const email =
    validarEmailUsuario.safeParse(emision.email);

  const hash =
    hashTokenUsuario(emision.token);

  if (!email.success || !hash) {
    return null;
  }

  const enlace =
    construirEnlace(modalidad, emision.token);

  if (!enlace) {
    return null;
  }

  return {
    destinatario: email.data,
    asunto: modalidad.asunto,
    texto: construirTexto(modalidad, enlace),
    html: construirHtml(modalidad, enlace),
    idempotencia: "usuario:" + tipo + ":" + hash
  };
}
