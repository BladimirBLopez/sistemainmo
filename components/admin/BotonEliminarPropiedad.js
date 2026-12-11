"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FiTrash2, FiAlertTriangle } from "react-icons/fi";

const BOTON =
  "flex min-h-[48px] w-full items-center justify-center gap-2 " +
  "rounded-xl border border-red-200 bg-white px-4 text-sm " +
  "font-semibold text-red-600 transition active:scale-95";

const CAJA =
  "animate-entrada space-y-3 rounded-2xl border " +
  "border-red-200 bg-red-50 p-4";

export default function BotonEliminarPropiedad({
  propiedadId, titulo, alEliminar
}) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [cargando, setCargando] = useState(false);

  async function eliminar() {
    if (cargando) return;
    setCargando(true);
    try {
      const r = await fetch(`/api/admin/propiedades/${propiedadId}`, {
        method: "DELETE"
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo eliminar.");
      toast.success("Propiedad eliminada");
      alEliminar?.();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error.");
      setConfirmar(false);
    } finally {
      setCargando(false);
    }
  }

  if (!confirmar) {
    return (
      <button
        type="button"
        onClick={() => setConfirmar(true)}
        className={BOTON}
      >
        <FiTrash2 size={17} /> Eliminar propiedad
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Confirmar eliminación"
      className={CAJA}>
      <p className="flex items-start gap-2 text-sm text-red-800">
        <FiAlertTriangle size={18} className="mt-0.5 shrink-0" />
        <span>
          ¿Eliminar <b>{titulo || "esta propiedad"}</b> para siempre?
          Se borran sus fotos, operaciones y datos. No se puede deshacer.
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setConfirmar(false)}
          disabled={cargando}
          className="btn btn-ghost min-h-[48px]">
          Cancelar
        </button>
        <button type="button" onClick={eliminar} disabled={cargando}
          className="btn btn-danger min-h-[48px] disabled:opacity-60">
          {cargando ? "Eliminando…" : "Sí, eliminar"}
        </button>
      </div>
    </div>
  );
}
