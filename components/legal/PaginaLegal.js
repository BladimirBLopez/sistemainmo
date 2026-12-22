import CabeceraPublica from "@/components/CabeceraPublica";
import NavPublica from "@/components/NavPublica";
import PiePagina from "@/components/PiePagina";

// Marco de las paginas de Privacidad y Terminos.
export default function PaginaLegal({ titulo, actualizado, secciones }) {
  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      <CabeceraPublica ancho="max-w-3xl" />
      <main className="mx-auto max-w-3xl px-4 pt-8">
        <h1 className="page-title">{titulo}</h1>
        <p className="mt-1 text-sm text-slate-500">Última actualización: {actualizado}</p>
        <div className="mt-6 space-y-6 rounded-xl border border-[#e2e6ec] bg-white p-5 sm:p-8">
          {secciones.map(([subtitulo, parrafos]) => (
            <section key={subtitulo}>
              <h2 className="font-semibold text-brand-950">{subtitulo}</h2>
              {parrafos.map(p => <p key={p.slice(0, 40)} className="mt-2 text-sm leading-relaxed text-slate-700">{p}</p>)}
            </section>
          ))}
        </div>
      </main>
      <PiePagina />
      <NavPublica />
    </div>
  );
}
