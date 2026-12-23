"use client";

import { confirmarIdentidad } from "@/components/seguridad/ConfirmarIdentidad";

async function enviar(cuerpo) {
  const respuesta = await fetch("/api/admin/equipo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });
  const datos = await respuesta.json().catch(() => ({}));
  return { ok: respuesta.ok, datos };
}

// Envia una accion de Equipo. Si la base pide confirmar la
// identidad (agregar o quitar un administrador), pide confirmar
// una vez (código de la app, huella o código de respaldo) y vuelve
// a intentar, como "confirma que eres tu" de Google.
export async function accionEquipo(cuerpo) {
  let r = await enviar(cuerpo);

  if (!r.ok && r.datos?.confirmar) {
    try {
      await confirmarIdentidad();
    } catch (fallo) {
      throw new Error(
        fallo?.message === "CANCELADO"
          ? "Cancelaste la confirmación. No se hizo ningún cambio."
          : "No pudimos confirmar tu identidad. No se hizo ningún cambio."
      );
    }

    r = await enviar(cuerpo);
  }

  if (!r.ok) throw new Error(r.datos?.error || "No se pudo completar. Intenta de nuevo.");

  return r.datos;
}
