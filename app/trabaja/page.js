import { cookies } from "next/headers";
import { LuBriefcase, LuDollarSign, LuSend, LuSmartphone, LuTarget, LuUserCheck } from "react-icons/lu";
import BloqueSolicitud from "@/components/BloqueSolicitud";
import PaginaPublica from "@/components/PaginaPublica";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { mensajeErrorAcceso } from "@/lib/errores-acceso";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trabaja con nosotros",
  description: "Únete como asesor inmobiliario: recibe clientes y gestiona tus ventas desde tu espacio."
};

const PASOS = [
  { Icono: LuSend, titulo: "Postulas con Google", texto: "Entras con tu cuenta y nos dejas tu celular." },
  { Icono: LuUserCheck, titulo: "Te aprobamos", texto: "Una charla corta con el equipo y te habilitamos." },
  { Icono: LuBriefcase, titulo: "Empiezas", texto: "Entras con la misma cuenta y recibes clientes." }
];

const VENTAJAS = [
  { Icono: LuTarget, titulo: "Clientes asignados", texto: "Los interesados te llegan solos, por turno." },
  { Icono: LuSmartphone, titulo: "Todo desde tu celular", texto: "Tus interesados, visitas, inmuebles y agenda en un solo lugar." },
  { Icono: LuDollarSign, titulo: "Tus comisiones a la vista", texto: "Ves cuánto ganas por cada venta y cuándo se te paga." }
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
      ventajas={VENTAJAS}
      pasos={PASOS}
    >
      <BloqueSolicitud tipo="asesor" token={token} usuario={usuario} error={error} />
    </PaginaPublica>
  );
}
