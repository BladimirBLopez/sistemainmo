import { sqlAuth as sql } from "@/lib/db";
import {
  validarRegistroUsuario
} from "@/lib/validacion-usuario";

export async function registrarUsuarioPendiente(datos) {
  const validacion =
    validarRegistroUsuario.safeParse(datos);

  if (!validacion.success) {
    return { estado: "datos_invalidos" };
  }

  const {
    nombre_completo,
    email
  } = validacion.data;

  const [resultado] = await sql`
    WITH rol_base AS (
      SELECT id
      FROM public.roles
      WHERE codigo = 'usuario'
        AND activo = true
    ),
    nuevo_usuario AS (
      INSERT INTO public.usuarios (
        nombre_completo,
        email,
        email_verificado_en,
        password_hash,
        estado
      )
      SELECT
        ${nombre_completo},
        ${email},
        NULL,
        NULL,
        'pendiente'
      FROM rol_base
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    ),
    nuevo_rol AS (
      INSERT INTO public.usuario_roles (
        usuario_id,
        rol_id
      )
      SELECT
        u.id,
        r.id
      FROM nuevo_usuario u
      CROSS JOIN rol_base r
      RETURNING usuario_id
    )
    SELECT
      EXISTS (
        SELECT 1 FROM rol_base
      ) AS rol_disponible,
      (
        SELECT usuario_id::text
        FROM nuevo_rol
      ) AS usuario_id
  `;

  if (!resultado?.rol_disponible) {
    return {
      estado: "registro_no_disponible"
    };
  }

  if (!resultado.usuario_id) {
    return {
      estado: "correo_existente"
    };
  }

  return {
    estado: "pendiente",
    usuarioId: resultado.usuario_id
  };
}
