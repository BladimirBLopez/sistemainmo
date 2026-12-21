import Link from "next/link";
import { cookies } from "next/headers";
import { FiCamera, FiCheckCircle, FiSearch } from "react-icons/fi";
import FormularioPublicar from "@/components/FormularioPublicar";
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
  sinacceso: "No se pudo entrar con esa cuenta. Si ya eres cliente, escríbenos y te enviamos tu invitación.",
  google: "No se pudo completar el inicio con Google. Intenta de nuevo.",
  intentos: "Demasiados intentos. Espera unos minutos."
};

export default async function PublicarPage({ searchParams }) {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const usuario = token ? await verificarSesionUsuario(token).catch(() => null) : null;
  const error = ERRORES[(await searchParams)?.error] || "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-brand-50/40">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
        <Link href="/" className="font-display text-lg font-black tracking-tight text-slate-900">
          BOLIVIA MARKET<span className="text-brand-600">.</span>
        </Link>
        <Link href={usuario ? "/acceso?seleccionar=1" : "/acceso"} className="text-sm font-semibold text-slate-600 hover:text-slate-900">
          {usuario ? "Mi acceso" : "Entrar"}
        </Link>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <section className="pt-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Propietarios</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">
            Vende o alquila tu inmueble con nosotros
          </h1>
          <p className="mt-2 text-slate-600">
            Lo revisamos, lo fotografiamos y lo publicamos por ti. Nada sale al público sin verificarlo.
          </p>
        </section>

        <ol className="grid gap-3 sm:grid-cols-3">
          {PASOS.map(({ Icono, titulo, texto }, i) => (
            <li key={titulo} className="card flex gap-3 !p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icono size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{i + 1}. {titulo}</p>
                <p className="mt-0.5 text-xs text-slate-500">{texto}</p>
              </div>
            </li>
          ))}
        </ol>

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
      </main>
    </div>
  );
}
