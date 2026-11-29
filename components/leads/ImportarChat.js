"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { FiMessageSquare, FiZap } from "react-icons/fi";

function poner(form, nombre, valor) {
  const el = form.elements.namedItem(nombre);
  if (!el || el.tagName === undefined || valor == null || valor === "") {
    return false;
  }
  const proto =
    el.tagName === "SELECT" ? HTMLSelectElement.prototype
    : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, String(valor));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

export default function ImportarChat({ modo = "admin" }) {
  const raiz = useRef(null);
  const [chat, setChat] = useState("");
  const [cargando, setCargando] = useState(false);

  async function analizar() {
    if (cargando) return;
    const form = raiz.current?.parentElement?.querySelector("form");
    if (!form) {
      toast.error("No se encontró el formulario.");
      return;
    }

    setCargando(true);
    try {
      const res = await fetch("/api/ia/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modo, chat }),
        cache: "no-store"
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(json.error || "No se pudo analizar.");

      const d = json.datos || {};
      const campos = [
        "nombre_contacto", "telefono", "email", "tipo_operacion",
        "tipo_inmueble", "ciudad", "zona", "presupuesto_min",
        "presupuesto_max", "moneda", "mensaje"
      ];
      let llenados = 0;
      for (const c of campos) if (poner(form, c, d[c])) llenados++;
      poner(form, "origen", "whatsapp");

      toast.success(
        llenados > 0
          ? `Se completaron ${llenados} campos. Revisa antes de guardar.`
          : "No se encontraron datos en la conversación."
      );
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <section ref={raiz} className="card">
      <div className="mb-3 flex items-center gap-2">
        <FiMessageSquare className="text-gold-600" />
        <h3 className="font-display font-bold text-slate-900">
          Crear desde un chat de WhatsApp
        </h3>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Pega la conversación. La IA propone los datos y tú los revisas antes
        de guardar. El texto se envía a Google Gemini para analizarlo.
      </p>
      <textarea
        className="input"
        rows={5}
        maxLength={8000}
        value={chat}
        onChange={e => setChat(e.target.value)}
        placeholder="Pega aquí la conversación..."
        aria-label="Conversación de WhatsApp"
      />
      <button
        type="button"
        onClick={analizar}
        disabled={cargando || chat.trim().length < 10}
        className="btn-gold mt-3"
      >
        <FiZap size={16} />
        {cargando ? "Analizando..." : "Analizar conversación"}
      </button>
    </section>
  );
}
