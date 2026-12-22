import CabeceraPublica from "@/components/CabeceraPublica";
import NavPublica from "@/components/NavPublica";

// Marco comun de las paginas publicas de solicitud:
// /publicar y /trabaja.
export default function PaginaPublica({ conSesion, etiqueta, titulo, texto, pasos, children }) {
  return (
    <div className="min-h-screen">
      <CabeceraPublica conSesion={conSesion} ancho="max-w-3xl" />

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-6">
        <section>
          <p className="text-sm font-semibold text-brand-600">{etiqueta}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-brand-950">{titulo}</h1>
          <p className="mt-2 max-w-[60ch] text-slate-600">{texto}</p>
        </section>

        <ol className="grid gap-3 sm:grid-cols-3">
          {pasos.map(({ Icono, titulo: t, texto: x }, i) => (
            <li key={t} className="card flex gap-3 !p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icono size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{i + 1}. {t}</p>
                <p className="mt-0.5 text-xs text-slate-500">{x}</p>
              </div>
            </li>
          ))}
        </ol>

        {children}
      </main>
      <NavPublica conSesion={conSesion} />
    </div>
  );
}
