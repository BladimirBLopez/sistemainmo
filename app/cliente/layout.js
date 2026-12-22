import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import MarcoPortal from "@/components/panel/MarcoPortal";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { resolverPerfilComercial } from "@/lib/autorizacion-usuario";
import { estadoClave } from "@/lib/clave-usuario";

// Solo entra quien tiene ficha de cliente; los demas van a /acceso
// (que los lleva a su espacio) sin ver antes la pantalla vacia.
export default async function Layout({ children }) {
  const almacen = await cookies();
  const token = almacen.get(USUARIO_COOKIE_NAME)?.value;
  const perfil = await resolverPerfilComercial(token, "cliente").catch(() => null);
  if (!perfil) redirect("/acceso");
  if ((await estadoClave(token).catch(() => null))?.debeCambiar) redirect("/acceso/clave");
  return <MarcoPortal etiqueta="Mi portal">{children}</MarcoPortal>;
}
