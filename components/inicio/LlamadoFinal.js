import Link from "next/link";
import { LuMessageCircle } from "react-icons/lu";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

// Cierre de la pagina: para dueños que quieren vender o alquilar.
export default function LlamadoFinal() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="titulo-llamado">
      <div className="flex flex-col gap-6 rounded-3xl bg-slate-900 px-6 py-8 text-white sm:px-10 sm:py-10 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="titulo-llamado" className="font-display text-2xl font-semibold sm:text-[1.75rem]">
            ¿Quieres vender o alquilar tu inmueble?
          </h2>
          <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-slate-300 sm:text-base">
            Lo revisamos, le tomamos fotos y lo mostramos a personas que buscan.
            Publicar es gratis: cobramos comisión solo si se vende o se alquila.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Link href="/publicar" className="btn bg-white text-slate-900 hover:bg-slate-100">Publicar mi inmueble</Link>
          <a href={enlaceWhatsappEmpresa("Hola, quiero vender o alquilar mi inmueble.")} target="_blank" rel="noopener noreferrer"
            className="btn border border-white/25 text-white hover:bg-white/10">
            <LuMessageCircle size={16} aria-hidden="true" /> Hablar por WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
