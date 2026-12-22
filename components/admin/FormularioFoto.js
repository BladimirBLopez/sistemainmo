"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AvisoCambios from "@/components/AvisoCambios";
import { toast } from "sonner";
import { AMBIENTES } from "@/lib/ambientes-fotos";
import { subirFotosPropiedad } from "@/lib/subir-fotos-cliente";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAXIMO = 20;

export default function FormularioFoto({ propiedadId, alActualizar, modo = "admin" }) {
  const router = useRouter();
  const archivoRef = useRef(null);
  const [ambiente, setAmbiente] = useState("otros");
  const [subiendo, setSubiendo] = useState(false);
  const [progreso, setProgreso] = useState("");
  const [error, setError] = useState("");

  function dejarSolo(pendientes) {
    try {
      const dt = new DataTransfer();
      pendientes.forEach(f => dt.items.add(f));
      if (archivoRef.current) archivoRef.current.files = dt.files;
    } catch {
      if (archivoRef.current) archivoRef.current.value = "";
    }
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (subiendo) return;
    const formulario = evento.currentTarget;
    setError("");

    const archivos = Array.from(archivoRef.current?.files || []);
    if (!archivos.length) { setError("Selecciona al menos una fotografía"); return; }
    if (archivos.length > MAXIMO) { setError("Máximo " + MAXIMO + " fotografías por vez"); return; }
    if (archivos.some(a => !TIPOS.includes(a.type))) { setError("Solo se permiten JPG, PNG o WebP"); return; }

    setSubiendo(true);
    try {
      const { exitos, pendientes, error: fallo } = await subirFotosPropiedad(
        propiedadId, archivos,
        { modo, ambiente, alProgreso: ({ actual, total }) => setProgreso("Subiendo " + actual + " de " + total + "…") }
      );

      if (exitos > 0) {
        formulario.dispatchEvent(new Event("guardado"));
        router.refresh();
        alActualizar?.();
      }

      if (pendientes.length) {
        dejarSolo(pendientes);
        const msg = exitos + " subida(s). Faltan " + pendientes.length + ": " + (fallo || "error al subir") + ". Pulsa Subir de nuevo.";
        setError(msg);
        toast.error(msg);
      } else {
        if (archivoRef.current) archivoRef.current.value = "";
        toast.success(exitos === 1 ? "Fotografía guardada" : exitos + " fotografías guardadas");
      }
    } finally {
      setSubiendo(false);
      setProgreso("");
    }
  }

  return (
    <form onSubmit={enviar} className="mt-5 space-y-4">
      <AvisoCambios />
      <div>
        <label htmlFor="ambiente-foto" className="label">Ambiente</label>
        <select id="ambiente-foto" value={ambiente} disabled={subiendo}
          onChange={e => setAmbiente(e.target.value)} className="input">
          {AMBIENTES.map(([clave, nombre]) => (
            <option key={clave} value={clave}>{nombre}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="fotografia" className="label">Fotografías</label>
        <input ref={archivoRef} id="fotografia" type="file" multiple
          accept="image/jpeg,image/png,image/webp" required disabled={subiendo}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-[#d6dce5] file:bg-white file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-900 hover:file:bg-slate-50" />
      </div>

      <p className="text-xs text-slate-500">
        Puedes elegir varias a la vez (máx. {MAXIMO}). Se comprimen en tu celular antes de subir.
      </p>

      {progreso && <p className="text-sm text-slate-600">{progreso}</p>}

      {error && (
        <p role="alert" className="text-sm text-red-600">{error}</p>
      )}

      <button type="submit" disabled={subiendo} className="btn-primary btn-sm">
        {subiendo ? "Subiendo…" : "Subir fotos"}
      </button>
    </form>
  );
}
