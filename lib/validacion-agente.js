// Datos de un asesor (alta y edición). Devuelve { datos } o { error }.
export function validarDatosAgente(entrada) {
  const nombre = typeof entrada.nombre_completo === "string"
    ? entrada.nombre_completo.trim()
    : "";

  const email = typeof entrada.email === "string"
    ? entrada.email.trim().toLowerCase()
    : "";

  const telefono = typeof entrada.telefono === "string"
    ? entrada.telefono.trim() || null
    : entrada.telefono === null || entrada.telefono === undefined
      ? null : false;

  if (nombre.length < 2 || nombre.length > 150) {
    return { error: "Nombre inválido" };
  }

  if (email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Correo electrónico inválido" };
  }

  if (
    telefono === false ||
    (telefono !== null && (telefono.length > 25 || !/^\+?[0-9\s().-]{7,25}$/.test(telefono)))
  ) {
    return { error: "Teléfono inválido" };
  }

  return { datos: { nombre, email, telefono } };
}
