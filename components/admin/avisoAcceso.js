"use client";

import { toast } from "sonner";
import { linkWhatsapp } from "@/components/leads/UiLead";

const SITIO = "https://sistemainmo.vercel.app/acceso";

// Mensaje de WhatsApp: "tu acceso esta listo, entra con tu Gmail".
export function mensajeAcceso({ nombre, email, telefono }) {
  const texto =
    `Hola ${nombre}, tu acceso a Bolivia Market ya está listo. ` +
    `Entra en ${SITIO} con tu cuenta de Google (${email}) y verás tu información.`;

  return {
    texto,
    whatsapp: linkWhatsapp(telefono, texto) ||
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
