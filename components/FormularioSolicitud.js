"use client";

import { useState } from "react";
import { FiCheckCircle } from "react-icons/fi";
import { normalizarNumero } from "@/lib/normalizar-numero";

// Formulario de "Quiero invertir" (tipo="inversion") y
// "Trabaja con nosotros" (tipo="asesor").
export default function FormularioSolicitud({ tipo, nombre = "", email = "" }) {
  const [estado, setEstado] = useState("formulario");
  const [mensaje, setMensaje] = useState("");
  const [campo, setCampo] = useState("");
  const inversion = tipo === "inversion";

  async function enviar(evento) {
    evento.preventDefault();
    if (estado === "enviando") return;

    const f = new FormData(evento.currentTarget);
    const monto = normalizarNumero(f.get("monto") || "");

    const datos = {
      tipo,
      nombre: String(f.get("nombre") || ""),
      telefono: String(f.get("telefono") || ""),
      email: String(f.get("email") || ""),
      mensaje: String(f.get("mensaje") || ""),
      web: String(f.get("web") || ""),
      ...(inversion
        ? { monto: monto === "" ? null : Number(monto), moneda: String(f.get("moneda") || "USD") }
        : { zona: String(f.get("zona") || ""), experiencia: String(f.get("experiencia") || "") })
    };

    setEstado("enviando");
    setMensaje("");
    setCampo("");

    try {
      const respuesta = await fetch("/api/publico/solicitud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const r = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        setCampo(r.campo || "");
        throw new Error(r.error || "No se pudo enviar. Intenta de nuevo.");
      }

      setEstado("listo");
    } catch (fallo) {
      setMensaje(fallo instanceof Error ? fallo.message : "No se pudo enviar.");
      setEstado("formulario");
    }
  }

  if (estado === "listo") {
    return (
      <section className="card space-y-3 text-center">
        <FiCheckCircle className="mx-auto text-emerald-500" size={44} aria-hidden="true" />
        <h2 className="font-display text-xl font-bold text-slate-900">¡Recibimos tu solicitud!</h2>
        <p className="text-sm text-slate-600">
          Te contactaremos pronto. Cuando quede aprobada, entra con tu Google y verás tu espacio.
        </p>
      </section>
    );
  }

  const invalido = n => (campo === n ? "true" : undefined);
  const ocupado = estado === "enviando";

  return (
    <form onSubmit={enviar} className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="nombre" className="label">Nombre completo *</label>
          <input id="nombre" name="nombre" required minLength={3} maxLength={150} defaultValue={nombre}
            className="input" aria-invalid={invalido("nombre")} />
        </div>
        <div>
          <label htmlFor="telefono" className="label">Teléfono o WhatsApp *</label>
          <input id="telefono" name="telefono" type="tel" required maxLength={25}
            placeholder="Ej: 70012345" className="input" aria-invalid={invalido("telefono")} />
        </div>
      </div>

      <div>
        <label htmlFor="email" className="label">Tu Gmail *</label>
        <input id="email" name="email" type="email" required maxLength={254} defaultValue={email}
          placeholder="tucorreo@gmail.com" className="input" aria-invalid={invalido("email")} />
        <p className="mt-1 text-xs text-slate-500">Con esta cuenta de Google entrarás a tu espacio.</p>
      </div>

      {inversion ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="monto" className="label">¿Cuánto quisieras invertir? (aprox.)</label>
            <input id="monto" name="monto" inputMode="decimal" maxLength={20} placeholder="Ej: 20.000" className="input" />
          </div>
          <div>
            <label htmlFor="moneda" className="label">Moneda</label>
            <select id="moneda" name="moneda" defaultValue="USD" className="input">
              <option value="USD">Dólares</option>
              <option value="BOB">Bolivianos</option>
            </select>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="zona" className="label">¿En qué zona o ciudad trabajarías?</label>
            <input id="zona" name="zona" maxLength={120} className="input" placeholder="Ej: Santa Cruz, zona norte" />
          </div>
          <div>
            <label htmlFor="experiencia" className="label">Experiencia en ventas</label>
            <input id="experiencia" name="experiencia" maxLength={300} className="input" placeholder="Ej: 2 años en inmobiliaria" />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="mensaje" className="label">Mensaje (opcional)</label>
        <textarea id="mensaje" name="mensaje" rows={3} maxLength={1000} className="input" />
      </div>

      <input name="web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      {mensaje && <p role="alert" className="alert alert-warn">{mensaje}</p>}

      <button type="submit" disabled={ocupado} className="btn-primary w-full py-3.5 text-base">
        {ocupado ? "Enviando..." : "Enviar solicitud"}
      </button>
    </form>
  );
}
