// Origen publico canonico de SistemaInmo.
// No depende de encabezados enviados por el cliente.

export const ORIGEN_PUBLICO =
  "https://sistemainmo.vercel.app";

export function origenPublicoValido(request) {
  try {
    return new URL(request.url).origin ===
      ORIGEN_PUBLICO;
  } catch {
    return false;
  }
}
