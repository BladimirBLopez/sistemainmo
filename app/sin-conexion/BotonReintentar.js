"use client";

export default function BotonReintentar() {
  return (
    <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-6">
      Reintentar
    </button>
  );
}
