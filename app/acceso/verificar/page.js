import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import {
  obtenerAccesoComercial,
  obtenerAdministradorCentral,
  obtenerEstadoMfaUsuario
} from "@/lib/autorizacion-usuario";
import { estadoMetodos } from "@/lib/mfa-codigo";
import VerificarIdentidad from "@/components/VerificarIdentidad";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confirma que eres tú",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

// Paso 2 del ingreso, solo para administradores.
export default async function VerificarPage() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  if (!token) redirect("/acceso");

  const [estado, administrador, acceso, metodos] = await Promise.all([
    obtenerEstadoMfaUsuario(token),
    obtenerAdministradorCentral(token),
    obtenerAccesoComercial(token),
    estadoMetodos(token)
  ]);

  if (!estado) redirect("/acceso");
  if (administrador) redirect("/admin");
  if (!estado.administrador) redirect("/acceso?seleccionar=1");

  return (
    <VerificarIdentidad
      nombre={acceso?.usuario?.nombre?.split(" ")[0] || "Hola"}
      tieneFactor={estado.tieneFactor}
      metodos={metodos || { app: false, huellas: 0, respaldo: 0 }}
      pidePassword={!estado.tieneFactor && estado.tienePassword}
      recienEntro={estado.recienEntro}
    />
  );
}
