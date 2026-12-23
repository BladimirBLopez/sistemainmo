import { FcGoogle } from "react-icons/fc";
import { LuBriefcase, LuCreditCard, LuHouse } from "react-icons/lu";

const MOTIVOS = [
  { Icono: LuHouse, texto: "Publica tu inmueble y sigue su estado." },
  { Icono: LuCreditCard, texto: "Si compraste, mira tus cuotas y pagos." },
  { Icono: LuBriefcase, texto: "Asesores e inversionistas: entra con Google o con el correo y la contraseña que te enviamos." }
];

// Lo mismo en la ventana "Entrar" y en /acceso: una sola puerta.
// Con Google entrar y crear cuenta es lo mismo.
// motivos: la lista de para que sirve la cuenta (en /acceso no va,
// alli sigue el formulario con correo y contraseña).
export default function OpcionesIngreso({ desactivado = false, motivos = true }) {
  return (
    <div className="space-y-4">
      <a href={desactivado ? undefined : "/api/auth/google"} aria-disabled={desactivado} rel="noreferrer"
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-brand-300 hover:bg-slate-50">
        <FcGoogle size={20} aria-hidden="true" /> Continuar con Google
      </a>
      {motivos && <p className="text-center text-xs text-slate-500">
        Si es tu primera vez, tu cuenta se crea sola con Google.
      </p>}
      {motivos && <ul className="space-y-2 border-t border-slate-100 pt-4">
        {MOTIVOS.map(({ Icono, texto }) => (
          <li key={texto} className="flex items-start gap-2.5 text-sm text-slate-600">
            <Icono className="mt-0.5 shrink-0 text-brand-600" size={15} aria-hidden="true" />
            {texto}
          </li>
        ))}
      </ul>}
    </div>
  );
}
