import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import MarcoPortal from "@/components/panel/MarcoPortal";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { estadoClave } from "@/lib/clave-usuario";

export default async function Layout({ children }) {
  // Contraseña provisoria: primero la cambia. El permiso lo revisa la pagina.
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  if ((await estadoClave(token).catch(() => null))?.debeCambiar) redirect("/acceso/clave");
  return <MarcoPortal etiqueta="Inversionista">{children}</MarcoPortal>;
}
