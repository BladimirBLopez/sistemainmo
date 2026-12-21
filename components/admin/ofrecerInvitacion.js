"use client";

import { toast } from "sonner";
import { linkWhatsapp } from "@/components/leads/UiLead";

// Mensaje y enlace de WhatsApp de una invitacion.
export function mensajeInvitacion({ nombre, email, enlace, telefono }) {
  const texto =
    `Hola ${nombre}, ya puedes ver tu información en nuestro sistema. ` +
    `Abre este enlace y entra con tu cuenta de Google (${email}). ` +
    `Vence en 24 horas:\n${enlace}`;

  return {
    texto,
    whatsapp: linkWhatsapp(telefono, texto) ||
      `https://wa.me/?text=${encodeURIComponent(texto)}`
  };
}

// Despues de registrar una venta, inversion o asesor: la
// invitacion ya esta creada; solo falta enviarla.
export function ofrecerInvitacion(invitacion) {
  if (!invitacion?.enlace) return;

  const { whatsapp } = mensajeInvitacion(invitacion);

  toast(`Acceso listo para ${invitacion.nombre}`, {
    description: "Envíale su invitación para que vea su información.",
    duration: Infinity,
    closeButton: true,
    action: {
      label: "Enviar por WhatsApp",
      onClick: () => window.open(whatsapp, "_blank", "noopener")
    }
  });
}
