import Link from "next/link";

// Marco comun de las paginas publicas de solicitud:
// /publicar, /invertir y /trabaja.
export default function PaginaPublica({ conSesion, etiqueta, titulo, texto, pasos, children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-brand-50/40">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
        <Link href="/" className="font-display text-lg font-black tracking-tight text-slate-900">
          BOLIVIA MARKET<span className="text-brand-600">.</span>
        </Link>
        <Link href={conSesion ? "/acceso?seleccionar=1" : "/acceso"} className="text-sm font-semibold text-slate-600 hover:text-slate-900">
          {conSesion ? "Mi cuenta" : "Entrar"}
        </Link>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <section className="pt-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">{etiqueta}</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">{titulo}</h1>
          <p className="mt-2 text-slate-600">{texto}</p>
        </section>

        <ol className="grid gap-3 sm:grid-cols-3">
          {pasos.map(({ Icono, titulo: t, texto: x }, i) => (
            <li key={t} className="card flex gap-3 !p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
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
    </div>
  );
}
