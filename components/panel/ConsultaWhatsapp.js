import { FiMessageCircle } from "react-icons/fi";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

// Pie de los portales: escribir a la empresa por WhatsApp.
export default function ConsultaWhatsapp({ pregunta, mensaje }) {
  return (
    <a
      href={enlaceWhatsappEmpresa(mensaje)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 transition hover:bg-emerald-100"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
        <FiMessageCircle size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm text-emerald-900">{pregunta}</span>
        <span className="block font-semibold text-emerald-800">Escríbenos por WhatsApp</span>
      </span>
    </a>
  );
}
