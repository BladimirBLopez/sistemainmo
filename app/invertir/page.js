import { cookies } from "next/headers";
import { FiBarChart2, FiFileText, FiSend } from "react-icons/fi";
import FormularioSolicitud from "@/components/FormularioSolicitud";
import PaginaPublica from "@/components/PaginaPublica";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Invierte con nosotros | BOLIVIA MARKET",
  description: "Invierte en proyectos inmobiliarios con seguimiento digital desde tu portal."
};

const PASOS = [
  { Icono: FiSend, titulo: "Nos escribes", texto: "Cuéntanos cuánto quisieras invertir." },
  { Icono: FiFileText, titulo: "Reunión y contrato", texto: "Te presentamos los proyectos y firmamos." },
  { Icono: FiBarChart2, titulo: "Sigues tu inversión", texto: "Desde tu portal, con tu Google." }
];

export default async function InvertirPage() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;

  return (
    <PaginaPublica
      conSesion={Boolean(usuario)}
      etiqueta="Inversionistas"
      titulo="Invierte en proyectos inmobiliarios"
      texto="Proyectos reales en construcción, contratos claros y seguimiento de tu inversión en línea."
      pasos={PASOS}
    >
      <FormularioSolicitud tipo="inversion" nombre={usuario?.nombre} email={usuario?.email} />
    </PaginaPublica>
  );
}
