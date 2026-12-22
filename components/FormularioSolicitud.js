"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizarNumero } from "@/lib/normalizar-numero";

// Formulario de "Trabaja con nosotros" (tipo="asesor") y
// "Quiero invertir" (tipo="inversionista"). La persona ya entro
// con Google: el correo es el de su cuenta y no se escribe.
export default function FormularioSolicitud({ tipo, nombre = "", email = "" }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [campo, setCampo] = useState("");
  const inversion = tipo === "inversionista";

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;

    const f = new FormData(evento.currentTarget);
    const texto = n => String(f.get(n) || "").trim() || null;
    const monto = normalizarNumero(f.get("monto") || "");

    const datos = {
      tipo,
      nombre: String(f.get("nombre") || ""),
      telefono: String(f.get("telefono") || ""),
      mensaje: texto("mensaje"),
      ...(inversion
        ? { monto: monto === "" ? null : Number(monto), moneda: String(f.get("moneda") || "USD") }
        : { zona: texto("zona"), experiencia: texto("experiencia") })
    };

    setEnviando(true);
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

      // La pagina pasa a mostrar "Tu solicitud está en revisión".
      router.refresh();
    } catch (fallo) {
      setMensaje(fallo instanceof Error ? fallo.message : "No se pudo enviar.");
      setEnviando(false);
    }
  }

  const invalido = n => (campo === n ? "true" : undefined);

  return (
    <form onSubmit={enviar} className="card space-y-4">
      <p className="text-sm text-slate-600">
        Enviarás la solicitud con tu cuenta <strong className="font-semibold text-slate-900">{email}</strong>.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="nombre" className="label">Nombre completo</label>
          <input id="nombre" name="nombre" required minLength={3} maxLength={150} defaultValue={nombre}
            autoComplete="name" className="input" aria-invalid={invalido("nombre")} />
        </div>
        <div>
          <label htmlFor="telefono" className="label">Celular o WhatsApp</label>
          <input id="telefono" name="telefono" type="tel" required maxLength={25} autoComplete="tel"
            placeholder="Ej: 70012345" className="input" aria-invalid={invalido("telefono")} />
        </div>
      </div>

      {inversion ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="monto" className="label">¿Cuánto quisieras invertir? (aproximado, opcional)</label>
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
            <label htmlFor="zona" className="label">Zona o ciudad donde trabajarías</label>
            <input id="zona" name="zona" maxLength={120} className="input" placeholder="Ej: Santa Cruz, zona norte" />
          </div>
          <div>
            <label htmlFor="experiencia" className="label">Experiencia en ventas</label>
            <input id="experiencia" name="experiencia" maxLength={300} className="input" placeholder="Ej: 2 años en inmobiliaria" />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="mensaje" className="label">Algo más que quieras contarnos (opcional)</label>
        <textarea id="mensaje" name="mensaje" rows={3} maxLength={600} className="input" />
      </div>

      {mensaje && <p role="alert" className="alert alert-warn">{mensaje}</p>}

      <button type="submit" disabled={enviando} className="btn-primary w-full py-3.5 text-base">
        {enviando ? "Enviando…" : "Enviar solicitud"}
      </button>
    </form>
  );
}
