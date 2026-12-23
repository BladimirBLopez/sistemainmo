import { LuCheck } from "react-icons/lu";
import CabeceraPublica from "@/components/CabeceraPublica";
import NavPublica from "@/components/NavPublica";
import PiePagina from "@/components/PiePagina";

// Marco comun de las paginas publicas de solicitud: /publicar y
// /trabaja. Arriba la propuesta y sus ventajas; al costado lo que
// la persona hace (entrar con Google o el formulario corto).
// ancho: el contenido es un formulario largo; va debajo, con los
// pasos al costado.
function Pasos({ pasos, vertical = false }) {
  return (
    <ol className={vertical ? "space-y-5" : "grid gap-8 md:grid-cols-3 md:gap-6"}>
      {pasos.map(({ Icono, titulo, texto }, i) => (
        <li key={titulo} className="relative flex gap-4 md:block">
          {!vertical && i < pasos.length - 1 && (
            <span aria-hidden="true" className="absolute left-14 right-0 top-6 hidden h-px bg-slate-200 md:block" />
          )}
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-sm">
            <Icono size={20} aria-hidden="true" />
          </span>
          <div className={vertical ? "" : "md:mt-4"}>
            <p className="text-xs font-semibold text-brand-700">Paso {i + 1}</p>
            <p className="font-semibold text-slate-900">{titulo}</p>
            <p className="mt-0.5 text-sm text-slate-500">{texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function PaginaPublica({ conSesion, etiqueta, titulo, texto, ventajas = [], pasos, ancho = false, children }) {
  const portada = (
    <div>
      <span className="badge-brand">{etiqueta}</span>
      <h1 className="mt-4 font-display text-[2rem] font-semibold leading-[1.1] tracking-tight text-slate-900 md:text-5xl">{titulo}</h1>
      <p className="mt-4 max-w-[55ch] text-lg text-slate-600">{texto}</p>
      {!ancho && ventajas.length > 0 && (
        <ul className="mt-8 space-y-4">
          {ventajas.map(({ Icono = LuCheck, titulo: t, texto: x }) => (
            <li key={t} className="flex gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Icono size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold text-slate-900">{t}</span>
                <span className="block text-sm text-slate-500">{x}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-white">
      <CabeceraPublica conSesion={conSesion} />

      <main>
        {ancho ? (
          <>
            <section className="border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/70">
              <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">{portada}</div>
            </section>
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 space-y-4">{children}</div>
              <aside className="lg:sticky lg:top-20 lg:self-start">
                <h2 className="mb-5 font-display text-lg font-semibold text-slate-900">Cómo sigue</h2>
                <Pasos pasos={pasos} vertical />
              </aside>
            </div>
          </>
        ) : (
          <>
            <section className="border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/70">
              <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start lg:gap-16">
                {portada}
                <div className="space-y-4 lg:sticky lg:top-20">{children}</div>
              </div>
            </section>
            <section className="mx-auto max-w-6xl px-4 py-12 md:py-16">
              <h2 className="font-display text-2xl font-semibold text-slate-900">Cómo funciona</h2>
              <div className="mt-8"><Pasos pasos={pasos} /></div>
            </section>
          </>
        )}
      </main>

      <PiePagina conSesion={conSesion} />
      <NavPublica conSesion={conSesion} />
    </div>
  );
}
