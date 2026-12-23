"use client";

// Envia una accion de Equipo (agregar o quitar personas, dar
// contraseñas). Las reglas estan en el servidor y en la base.
export async function accionEquipo(cuerpo) {
  const respuesta = await fetch("/api/admin/equipo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) throw new Error(datos?.error || "No se pudo completar. Intenta de nuevo.");

  return datos;
}
