"use client";

export default function BotonImprimir() {
  return (
    <button type="button" onClick={() => window.print()}
      className="btn-primary px-4 py-2 text-sm print:hidden">
      Imprimir / Guardar PDF
    </button>
  );
}
