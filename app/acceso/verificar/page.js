import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import {
  obtenerAccesoComercial,
  obtenerAdministradorCentral,
  obtenerEstadoMfaUsuario
} from "@/lib/autorizacion-usuario";
import VerificarIdentidad from "@/components/VerificarIdentidad";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confirma que eres tú | BOLIVIA MARKET",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

// Paso 2 del ingreso, solo para administradores.
export default async function VerificarPage() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  if (!token) redirect("/acceso");

  const [estado, administrador, acceso] = await Promise.all([
    obtenerEstadoMfaUsuario(token),
    obtenerAdministradorCentral(token),
    obtenerAccesoComercial(token)
  ]);

  if (!estado) redirect("/acceso");
  if (administrador) redirect("/admin");
  if (!estado.administrador) redirect("/acceso?seleccionar=1");

  return (
    <VerificarIdentidad
      nombre={acceso?.usuario?.nombre?.split(" ")[0] || "Hola"}
      tieneFactor={estado.tieneFactor}
      pidePassword={!estado.tieneFactor && estado.tienePassword}
      recienEntro={estado.recienEntro}
    />
  );
}
