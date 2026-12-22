"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

async function comprimir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error("No se pudo leer la imagen"));
      i.src = url;
    });
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise(ok => lienzo.toBlob(ok, "image/jpeg", 0.8));
    if (!blob) throw new Error("No se pudo preparar la imagen");
    return new File([blob], "comprobante.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function BotonComprobante({ id }) {
  const router = useRouter();
  const entrada = useRef(null);
  const [enviando, setEnviando] = useState(false);

  async function elegir(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo || enviando) return;
    setEnviando(true);
    try {
      const imagen = await comprimir(archivo);
      const formulario = new FormData();
      formulario.append("comprobante", imagen);
      const respuesta = await fetch(`/api/admin/pagos/${id}/comprobante`, {
        method: "POST",
        body: formulario
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo subir el comprobante");
      toast.success(resultado.mensaje || "Comprobante guardado");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo subir el comprobante");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <input ref={entrada} type="file" accept="image/*" className="hidden" onChange={elegir} />
      <button type="button" disabled={enviando} onClick={() => entrada.current?.click()}
        className="font-semibold text-brand-700 hover:underline disabled:opacity-50">
        {enviando ? "Subiendo..." : "Adjuntar comprobante"}
      </button>
    </>
  );
}
