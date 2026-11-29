import Link from "next/link";
import { CUESTIONARIOS } from "./cuestionarios";

export const metadata = {
  title: "Cuestionarios | Bolivia Market",
  robots: { index: false, follow: false }
};

export default function IndiceCuestionarios() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-slate-900">
        Cuestionarios Bolivia Market
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Elige uno y responde con calma. Al final se abrirá WhatsApp con tus
        respuestas listas para enviar.
      </p>
      <ul className="mt-6 space-y-3">
        {CUESTIONARIOS.map(c => (
          <li key={c.id}>
            <Link href={`/cuestionario/${c.id}`} className="card block transition hover:shadow-lift">
              <p className="font-semibold text-slate-900">{c.titulo}</p>
              <p className="mt-1 text-sm text-slate-500">
                {c.resumen} · {c.preguntas.length} preguntas
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
