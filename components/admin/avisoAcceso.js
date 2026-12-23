"use client";

import { toast } from "sonner";
import { enlaceWhatsapp } from "@/lib/formato";
import { EMPRESA } from "@/lib/empresa";

const SITIO = "https://sistemainmo.vercel.app/acceso";

// Mensaje de WhatsApp: "tu acceso esta listo, entra con tu Gmail".
// Con clave: le llegan su correo y su contraseña provisoria.
export function mensajeAcceso({ nombre, email, telefono, tipo, clave }) {
  const texto = clave
    ? `Hola ${nombre}, ya tienes acceso a ${EMPRESA.nombre}${tipo === "admin" ? " como administrador" : ""}.\n\n` +
      `Entra en: ${SITIO}\n` +
      `Correo: ${email}\n` +
      `Contraseña provisoria: ${clave}\n\n` +
      `Al entrar te pedirá crear tu propia contraseña.`
    : tipo === "admin"
    ? `Hola ${nombre}, te agregamos como administrador de ${EMPRESA.nombre}. ` +
      `Entra en ${SITIO} con tu cuenta de Google (${email}).`
    : `Hola ${nombre}, tu acceso a ${EMPRESA.nombre} ya está listo. ` +
      `Entra en ${SITIO} con tu cuenta de Google (${email}) y verás tu información.`;

  return {
    texto,
    whatsapp: enlaceWhatsapp(telefono, texto) ||
      `https://wa.me/?text=${encodeURIComponent(texto)}`
  };
}

// Despues de registrar una venta, inversion o asesor.
export function ofrecerAviso(aviso) {
  if (!aviso?.email) return;

  toast(`Acceso listo para ${aviso.nombre}`, {
    description: `Entra con Google usando ${aviso.email}.`,
    duration: Infinity,
    closeButton: true,
    action: {
      label: "Avisar por WhatsApp",
      onClick: () => window.open(mensajeAcceso(aviso).whatsapp, "_blank", "noopener")
    }
  });
}
