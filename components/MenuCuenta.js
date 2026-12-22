import Link from "next/link";
import { FiUser } from "react-icons/fi";
import BotonSalir from "@/components/BotonSalir";

// Cabecera de los portales: volver a Mi cuenta y cerrar sesion.
export default function MenuCuenta() {
  return (
    <div className="flex items-center gap-1">
      <Link
        href="/acceso?seleccionar=1"
        className="flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
      >
        <FiUser size={16} aria-hidden="true" />
        Mi cuenta
      </Link>
      <BotonSalir compacto />
    </div>
  );
}
