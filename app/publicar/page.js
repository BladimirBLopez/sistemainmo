import { cookies } from "next/headers";
import { FiCamera, FiCheckCircle, FiSearch } from "react-icons/fi";
import FormularioPublicar from "@/components/FormularioPublicar";
import PaginaPublica from "@/components/PaginaPublica";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Publica tu propiedad | BOLIVIA MARKET",
  description: "Vende o alquila tu inmueble con Bolivia Market: lo revisamos, lo fotografiamos y lo publicamos por ti."
};

const PASOS = [
  { Icono: FiSearch, titulo: "Nos envías los datos", texto: "Tipo, zona, precio y fotos. Toma 3 minutos." },
  { Icono: FiCamera, titulo: "Un asesor la verifica", texto: "Te contactamos, visitamos el inmueble y acordamos condiciones." },
  { Icono: FiCheckCircle, titulo: "La publicamos", texto: "Sigue su estado desde tu portal." }
];

const ERRORES = {
  sinacceso: "No se pudo entrar con esa cuenta. Intenta de nuevo o escríbenos por WhatsApp.",
  google: "No se pudo completar el inicio con Google. Intenta de nuevo.",
  intentos: "Demasiados intentos. Espera unos minutos."
};

export default async function PublicarPage({ searchParams }) {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;
  const error = ERRORES[(await searchParams)?.error] || "";

  return (
    <PaginaPublica
      conSesion={Boolean(usuario)}
      etiqueta="Propietarios"
      titulo="Vende o alquila tu inmueble con nosotros"
      texto="Lo revisamos, lo fotografiamos y lo publicamos por ti. Nada sale al público sin verificarlo."
      pasos={PASOS}
    >
      {error && <p role="alert" className="alert alert-warn">{error}</p>}

      {usuario ? (
        <FormularioPublicar nombre={usuario.nombre} email={usuario.email} />
      ) : (
        <section className="card space-y-4 text-center">
          <h2 className="font-display text-xl font-bold text-slate-900">Empieza en un toque</h2>
          <p className="text-sm text-slate-600">
            Entra con tu cuenta de Google. No necesitas crear contraseña.
          </p>
          <a href="/api/auth/google?destino=publicar" rel="noreferrer" className="btn-primary inline-flex w-full justify-center py-3 sm:w-auto sm:px-10">
            Continuar con Google
          </a>
        </section>
      )}
    </PaginaPublica>
  );
}
