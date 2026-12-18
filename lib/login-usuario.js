import { sqlAuth as sql } from "@/lib/db";
import {
  validarLoginUsuario
} from "@/lib/validacion-usuario";
import {
  verificarPassword
} from "@/lib/password";

export async function autenticarUsuarioPassword(datos) {
  const validacion =
    validarLoginUsuario.safeParse(datos);

  if (!validacion.success) {
    return null;
  }

  const {
    email,
    password
  } = validacion.data;

  const [usuario] = await sql`
    SELECT
      id::text AS id,
      password_hash,
      estado,
      email_verificado_en,
      session_version::text AS session_version
    FROM public.usuarios
    WHERE email = ${email}
    LIMIT 1
  `;

  const passwordCorrecta =
    await verificarPassword(
      password,
      usuario?.password_hash
    );

  if (
    !usuario ||
    !passwordCorrecta ||
    usuario.estado !== "activo" ||
    !usuario.email_verificado_en
  ) {
    return null;
  }

  return {
    usuarioId: usuario.id,
    sessionVersion: usuario.session_version
  };
}
