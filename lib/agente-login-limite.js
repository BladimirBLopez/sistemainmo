import { reservarIntentoCompartido } from "@/lib/login-limite";
import { sqlAuth } from "@/lib/db";

export async function reservarIntentoAgente(ipHash, maximo = 5) {
  return reservarIntentoCompartido("agente", ipHash, maximo);
}

export async function limpiarFallosAgente(ipHash) {
  await sqlAuth`
    DELETE FROM public.agente_login_intentos
    WHERE ip_hash = ${ipHash}
  `;
}
