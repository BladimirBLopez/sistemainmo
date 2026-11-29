import Link from "next/link";
import { notFound } from "next/navigation";
import FormularioCuestionario from "../FormularioCuestionario";
import { CUESTIONARIOS } from "../cuestionarios";

export function generateStaticParams() {
  return CUESTIONARIOS.map(c => ({ id: c.id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const c = CUESTIONARIOS.find(x => x.id === id);
  return {
    title: `${c ? c.titulo : "Cuestionario"} | Bolivia Market`,
    robots: { index: false, follow: false }
  };
}

export default async function PaginaCuestionario({ params }) {
  const { id } = await params;
  const cuestionario = CUESTIONARIOS.find(c => c.id === id);
  if (!cuestionario) notFound();

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link href="/cuestionario" className="text-sm font-medium text-brand-700 hover:underline">
        ← Todos los cuestionarios
      </Link>
      <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">
        {cuestionario.titulo}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Responde con calma. Al final se abrirá WhatsApp con tus respuestas
        listas para enviar.
      </p>
      <FormularioCuestionario cuestionario={cuestionario} />
    </main>
  );
}
