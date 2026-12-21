import { cookies } from "next/headers";
import { COOKIE_NAME } from "@/lib/auth";
import {
  obtenerAdministradorCentral
} from "@/lib/autorizacion-usuario";

// Administrador = cuenta central con rol admin y el
// dispositivo de seguridad verificado en esta sesion.
// Sin token, lee la cookie de sesion de la solicitud.
export async function verificarSesion(token = undefined) {
  try {
    const credencial = token === undefined
      ? (await cookies()).get(COOKIE_NAME)?.value
      : token;

    return Boolean(
      await obtenerAdministradorCentral(credencial)
    );
  } catch (error) {
    console.error("verificarSesion admin:", error?.code);
    return false;
  }
}
