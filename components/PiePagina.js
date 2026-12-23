import Link from "next/link";
import { LuClock, LuMapPin, LuMessageCircle } from "react-icons/lu";
import { EMPRESA, enlaceWhatsappEmpresa } from "@/lib/empresa";

// Pie de las paginas publicas: quienes somos, contacto y enlaces.
export default function PiePagina({ conSesion = false }) {
  return (
    <footer className="mt-16 bg-brand-950 text-sm text-brand-100/80">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="font-display text-base font-semibold text-white">BOLIVIA MARKET</p>
          <p className="max-w-[36ch]">{EMPRESA.rubro}. Proyectos propios e inmuebles verificados en toda Bolivia.</p>
          <ul className="space-y-1.5">
            <li className="flex gap-2"><LuMapPin className="mt-0.5 shrink-0" aria-hidden="true" /> {EMPRESA.direccion}</li>
            <li className="flex gap-2"><LuClock className="mt-0.5 shrink-0" aria-hidden="true" /> {EMPRESA.horario}</li>
            <li>
              <a href={enlaceWhatsappEmpresa()} target="_blank" rel="noopener noreferrer"
                className="flex gap-2 font-medium text-white hover:underline">
                <LuMessageCircle className="mt-0.5 shrink-0" aria-hidden="true" /> WhatsApp {EMPRESA.telefonoVisible}
              </a>
            </li>
          </ul>
        </div>
        <nav aria-label="Inmuebles" className="space-y-2">
          <p className="font-medium text-white">Inmuebles</p>
          <Link href="/?operacion=venta#inmuebles" className="block hover:text-white">Comprar</Link>
          <Link href="/?operacion=alquiler#inmuebles" className="block hover:text-white">Alquilar</Link>
          <Link href="/?operacion=anticretico#inmuebles" className="block hover:text-white">Anticrético</Link>
          <Link href="/mapa" className="block hover:text-white">Buscar en el mapa</Link>
        </nav>
        <nav aria-label="Servicios" className="space-y-2">
          <p className="font-medium text-white">Servicios</p>
          <Link href="/#proyectos" className="block hover:text-white">Proyectos propios</Link>
          <Link href="/publicar" className="block hover:text-white">Vender o alquilar mi inmueble</Link>
          <Link href="/#servicios" className="block hover:text-white">Construcción a pedido</Link>
          <Link href="/#servicios" className="block hover:text-white">Administración de alquileres</Link>
        </nav>
        <nav aria-label="Empresa" className="space-y-2">
          <p className="font-medium text-white">{EMPRESA.nombre}</p>
          <Link href="/trabaja" className="block hover:text-white">Trabaja con nosotros</Link>
          <Link href={conSesion ? "/acceso?seleccionar=1" : "/acceso"} className="block hover:text-white">
            {conSesion ? "Mi cuenta" : "Entrar"}
          </Link>
          <Link href="/privacidad" className="block hover:text-white">Privacidad</Link>
          <Link href="/terminos" className="block hover:text-white">Términos de uso</Link>
        </nav>
      </div>
      <p className="mx-auto max-w-6xl border-t border-white/10 px-4 py-4 text-xs text-brand-100/50">
        © {new Date().getFullYear()} {EMPRESA.nombre}. Precios y disponibilidad sujetos a confirmación.
      </p>
    </footer>
  );
}
