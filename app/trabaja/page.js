import { cookies } from "next/headers";
import { FiBriefcase, FiSend, FiUserCheck } from "react-icons/fi";
import BloqueSolicitud from "@/components/BloqueSolicitud";
import PaginaPublica from "@/components/PaginaPublica";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { mensajeErrorAcceso } from "@/lib/errores-acceso";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trabaja con nosotros | BOLIVIA MARKET",
  description: "Únete como asesor inmobiliario: recibe clientes y gestiona tus ventas desde tu espacio."
};

const PASOS = [
  { Icono: FiSend, titulo: "Postulas con Google", texto: "Entras con tu cuenta y nos dejas tu celular." },
  { Icono: FiUserCheck, titulo: "Te aprobamos", texto: "Una charla corta con el equipo y te habilitamos." },
  { Icono: FiBriefcase, titulo: "Empiezas", texto: "Entras con la misma cuenta y recibes clientes." }
];

export default async function TrabajaPage({ searchParams }) {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;
  const error = mensajeErrorAcceso((await searchParams)?.error);

  return (
    <PaginaPublica
      conSesion={Boolean(usuario)}
      etiqueta="Asesores"
      titulo="Trabaja con nosotros como asesor"
      texto="Te asignamos clientes interesados automáticamente y gestionas todo desde tu celular."
      pasos={PASOS}
    >
      <BloqueSolicitud tipo="asesor" token={token} usuario={usuario} error={error} />
    </PaginaPublica>
  );
}
