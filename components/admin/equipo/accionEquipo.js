"use client";

import { toast } from "sonner";
import { ejecutarMfa } from "@/lib/mfa-cliente";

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
// identidad (agregar o quitar un administrador), pide la huella
// o llave una vez y vuelve a intentar, como "confirma que eres tu"
// de Google antes de un cambio delicado.
export async function accionEquipo(cuerpo) {
  let r = await enviar(cuerpo);

  if (!r.ok && r.datos?.confirmar) {
    toast("Confirma que eres tú", { description: "Usa tu huella o llave de seguridad." });

    try {
      await ejecutarMfa("verificar_factor");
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
