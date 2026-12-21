import { cookies } from "next/headers";
import { FiBriefcase, FiSend, FiUserCheck } from "react-icons/fi";
import FormularioSolicitud from "@/components/FormularioSolicitud";
import PaginaPublica from "@/components/PaginaPublica";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trabaja con nosotros | BOLIVIA MARKET",
  description: "Únete como asesor inmobiliario: recibe clientes y gestiona tus ventas desde tu espacio."
};

const PASOS = [
  { Icono: FiSend, titulo: "Postulas", texto: "Nos dejas tus datos y experiencia." },
  { Icono: FiUserCheck, titulo: "Te aprobamos", texto: "Una charla corta con el equipo." },
  { Icono: FiBriefcase, titulo: "Empiezas", texto: "Entras con tu Google y recibes clientes." }
];

export default async function TrabajaPage() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;

  return (
    <PaginaPublica
      conSesion={Boolean(usuario)}
      etiqueta="Asesores"
      titulo="Trabaja con nosotros como asesor"
      texto="Te asignamos clientes interesados automáticamente y gestionas todo desde tu celular."
      pasos={PASOS}
    >
      <FormularioSolicitud tipo="asesor" nombre={usuario?.nombre} email={usuario?.email} />
    </PaginaPublica>
  );
}
