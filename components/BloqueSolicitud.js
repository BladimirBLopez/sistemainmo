import { FiCheckCircle, FiClock } from "react-icons/fi";
import FormularioSolicitud from "@/components/FormularioSolicitud";
import { obtenerAccesoComercial } from "@/lib/autorizacion-usuario";
import { misSolicitudes } from "@/lib/solicitudes";

// Lo que ve la persona en /trabaja o /invertir segun su caso:
//   sin sesion           -> "Continuar con Google"
//   ya tiene el acceso   -> boton a su espacio
//   solicitud pendiente  -> "En revision"
//   en otro caso         -> formulario (nombre y telefono)
const CONFIG = {
  asesor: { rol: "agente", destino: "trabaja", espacio: "/agente", nombreEspacio: "tu espacio comercial" },
  inversionista: { rol: "inversionista", destino: "invertir", espacio: "/inversionista", nombreEspacio: "tus inversiones" }
};

export default async function BloqueSolicitud({ tipo, token, usuario, error }) {
  const cfg = CONFIG[tipo];

  if (!usuario) {
    return (
      <section className="card space-y-4 text-center">
        {error && <p role="alert" className="alert alert-warn text-left">{error}</p>}
        <h2 className="font-display text-xl font-semibold text-brand-950">Primero, entra con Google</h2>
        <p className="mx-auto max-w-[46ch] text-sm text-slate-600">
          Usamos tu cuenta de Google para saber que eres tú. Con esa misma cuenta
          entrarás a {cfg.nombreEspacio} cuando te aprobemos. No necesitas contraseña.
        </p>
        <a href={`/api/auth/google?destino=${cfg.destino}`} rel="noreferrer"
          className="btn-primary inline-flex w-full justify-center py-3 sm:w-auto sm:px-10">
          Continuar con Google
        </a>
      </section>
    );
  }

  const [acceso, solicitudes] = await Promise.all([
    obtenerAccesoComercial(token).catch(() => null),
    misSolicitudes(usuario.id).catch(() => [])
  ]);

  if (acceso?.perfiles?.some(p => p.rol === cfg.rol)) {
    return (
      <section className="card space-y-3 text-center">
        <FiCheckCircle className="mx-auto text-emerald-600" size={40} aria-hidden="true" />
        <h2 className="font-display text-xl font-semibold text-brand-950">Ya tienes acceso</h2>
        <p className="text-sm text-slate-600">Tu cuenta {usuario.email} ya está habilitada.</p>
        <a href={cfg.espacio} className="btn-primary inline-flex justify-center px-8 py-3">
          Entrar a {cfg.nombreEspacio}
        </a>
      </section>
    );
  }

  const ultima = solicitudes.find(s => s.tipo === tipo);

  if (ultima?.estado === "pendiente") {
    return (
      <section className="card space-y-3 text-center">
        <FiClock className="mx-auto text-gold-600" size={40} aria-hidden="true" />
        <h2 className="font-display text-xl font-semibold text-brand-950">Tu solicitud está en revisión</h2>
        <p className="mx-auto max-w-[46ch] text-sm text-slate-600">
          La enviaste el {ultima.fecha.split("-").reverse().join("/")}. Te escribiremos por WhatsApp.
          Cuando la aprobemos, entra con {usuario.email} y verás {cfg.nombreEspacio}.
        </p>
      </section>
    );
  }

  return (
    <>
      {ultima?.estado === "rechazada" && (
        <p className="alert alert-info">
          Tu solicitud anterior no fue aprobada. Puedes enviar una nueva con más detalles.
        </p>
      )}
      <FormularioSolicitud tipo={tipo} nombre={usuario.nombre} email={usuario.email} />
    </>
  );
}
