import { cookies } from "next/headers";
import { LuCamera, LuCircleCheck, LuMessageCircle, LuSearch, LuSmartphone, LuUserCheck } from "react-icons/lu";
import FormularioPublicar from "@/components/FormularioPublicar";
import PaginaPublica from "@/components/PaginaPublica";
import TarjetaGoogle from "@/components/TarjetaGoogle";
import { EMPRESA, enlaceWhatsappEmpresa } from "@/lib/empresa";
import { mensajeErrorAcceso } from "@/lib/errores-acceso";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Publica tu propiedad",
  description: `Vende o alquila tu inmueble con ${EMPRESA.nombre}: lo revisamos, lo fotografiamos y lo publicamos por ti.`
};

const PASOS = [
  { Icono: LuSearch, titulo: "Nos envías los datos", texto: "Tipo, zona, precio y fotos. Toma 3 minutos." },
  { Icono: LuCamera, titulo: "Un asesor la verifica", texto: "Te contactamos, visitamos el inmueble y acordamos condiciones." },
  { Icono: LuCircleCheck, titulo: "La publicamos", texto: "Sigue su estado desde tu portal." }
];

const VENTAJAS = [
  { Icono: LuCamera, titulo: "Fotos y anuncio a nuestro cargo", texto: "Lo fotografiamos y preparamos el anuncio por ti." },
  { Icono: LuUserCheck, titulo: "Un asesor atiende cada consulta", texto: "Tú no tienes que responder a cada interesado." },
  { Icono: LuSmartphone, titulo: "Sigues todo desde tu celular", texto: "En tu portal ves si está en revisión, publicado, reservado o vendido." }
];

export default async function PublicarPage({ searchParams }) {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;
  const error = mensajeErrorAcceso((await searchParams)?.error);

  return (
    <PaginaPublica
      conSesion={Boolean(usuario)}
      etiqueta="Propietarios"
      titulo="Vende o alquila tu inmueble con nosotros"
      texto="Lo revisamos, lo fotografiamos y lo publicamos por ti. Nada sale al público sin verificarlo."
      ventajas={VENTAJAS}
      pasos={PASOS}
      ancho={Boolean(usuario)}
    >
      {usuario ? (
        <>
          {error && <p role="alert" className="alert alert-warn">{error}</p>}
          <FormularioPublicar nombre={usuario.nombre} email={usuario.email} />
        </>
      ) : (
        <TarjetaGoogle
          titulo="Empieza en un toque"
          texto="Entra con tu cuenta de Google y envíanos los datos de tu inmueble. Toma unos 3 minutos."
          destino="publicar"
          error={error}
        >
          <a href={enlaceWhatsappEmpresa("Hola, quiero vender o alquilar mi inmueble.")} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-800">
            <LuMessageCircle size={16} aria-hidden="true" /> ¿Prefieres hablar? Escríbenos por WhatsApp
          </a>
        </TarjetaGoogle>
      )}
    </PaginaPublica>
  );
}
