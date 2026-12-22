import "server-only";

import { cookies } from "next/headers";
import { sqlAuth } from "@/lib/db";
import { USUARIO_COOKIE_NAME, leerTokenUsuario } from "@/lib/auth-usuario";

// Cookie que recuerda si el menu lateral esta plegado (computadora).
// (MarcoPanel la escribe con el mismo nombre desde el navegador.)
const COOKIE_MENU = "panel_menu";

// Datos que el marco del panel muestra: quien entro (nombre y correo
// para el perfil del menu) y si el menu lateral va plegado.
// Solo muestra datos: el permiso de cada pantalla lo revisa la pagina.
export async function datosMarco() {
  const almacen = await cookies();
  const plegado = almacen.get(COOKIE_MENU)?.value === "plegado";

  let usuario = null;
  try {
    const identidad = await leerTokenUsuario(almacen.get(USUARIO_COOKIE_NAME)?.value);
    if (identidad) {
      const [fila] = await sqlAuth`
        SELECT nombre_completo, email, debe_cambiar_clave
        FROM public.usuarios
        WHERE id = ${identidad.id}::bigint
          AND session_version = ${identidad.version}::bigint
          AND estado = 'activo'
        LIMIT 1
      `;
      if (fila) usuario = { nombre: fila.nombre_completo, email: fila.email, debeCambiarClave: fila.debe_cambiar_clave };
    }
  } catch {
    usuario = null;
  }

  return { usuario, plegado };
}
