import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { estadoClave } from "@/lib/clave-usuario";
import FormularioClave from "@/components/FormularioClave";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contraseña",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

// Crear o cambiar la propia contraseña. Si es la provisoria que dio
// el administrador, este paso es obligatorio antes de seguir.
export default async function Page() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const [sesion, clave] = await Promise.all([
    verificarSesionUsuario(token).catch(() => null),
    estadoClave(token).catch(() => null)
  ]);

  if (!sesion || !clave) redirect("/acceso");

  return (
    <FormularioClave
      email={sesion.email}
      obligatoria={clave.debeCambiar}
      pedirActual={clave.tieneClave && !clave.debeCambiar}
      tieneClave={clave.tieneClave}
    />
  );
}
