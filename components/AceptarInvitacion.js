"use client";

import { useEffect, useRef, useState } from "react";
import { extraerTokenEnlace } from "@/lib/solicitud-usuario";

const MENSAJES = {
  vencida: "La invitación venció o ya fue usada. Pide una nueva a la constructora.",
  correo: "Entraste con una cuenta de Google distinta a la del correo invitado. Vuelve a abrir el enlace y elige la cuenta correcta.",
  cuenta: "Esa cuenta de Google no sirve para este acceso. Usa una cuenta de Gmail.",
  existente: "Ya existe una cuenta con ese correo. Entra desde la página de acceso.",
  sinacceso: "No se pudo activar tu acceso. Pide una nueva invitación.",
  google: "No se pudo completar el inicio con Google. Vuelve a abrir el enlace.",
  intentos: "Demasiados intentos. Espera unos minutos y vuelve a abrir el enlace.",
  reingresar: "Tu acceso quedó activado. Entra de nuevo desde la página de acceso.",
  enlace: "Este enlace no es válido. Abre el enlace completo que te enviaron."
};

export default function AceptarInvitacion({ error = null }) {
  const [token, setToken] = useState(null);
  const [aviso, setAviso] = useState(error ? MENSAJES[error] : "");
  const [ocupado, setOcupado] = useState(false);
  const leido = useRef(false);

  useEffect(() => {
    if (leido.current) return;
    leido.current = true;

    // Lee el token del enlace (#token=...) y lo borra de la barra.
    const encontrado = extraerTokenEnlace(window.location, window.history);

    if (encontrado) {
      setToken(encontrado);
    } else if (!error) {
      setAviso(MENSAJES.enlace);
    }
  }, [error]);

  async function continuarConGoogle() {
    if (!token || ocupado) return;

    setOcupado(true);
    setAviso("");

    try {
      const respuesta = await fetch("/api/auth/google/invitacion", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });

      const datos = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok || typeof datos.destino !== "string") {
        throw new Error(datos.error || MENSAJES.google);
      }

      const destino = new URL(datos.destino);

      if (
        destino.origin !== "https://accounts.google.com" ||
        destino.pathname !== "/o/oauth2/v2/auth"
      ) {
        throw new Error(MENSAJES.google);
      }

      window.location.assign(destino.href);
    } catch (fallo) {
      setAviso(fallo instanceof Error ? fallo.message : MENSAJES.google);
      setOcupado(false);
    }
  }

  return (
    <main className="card mx-auto mt-12 max-w-md space-y-4">
      <h1 className="page-title">Activa tu acceso</h1>

      <p className="text-sm text-slate-600">
        La constructora te invitó a ver tu información en línea.
        Entra con la cuenta de Google del correo al que llegó
        esta invitación.
      </p>

      {aviso && (
        <p role="alert" className="alert alert-warn">{aviso}</p>
      )}

      {token && (
        <button
          type="button"
          onClick={continuarConGoogle}
          disabled={ocupado}
          className="btn-primary w-full py-3"
        >
          {ocupado ? "Abriendo Google..." : "Continuar con Google"}
        </button>
      )}

      <p className="text-xs text-slate-500">
        La invitación vence en 24 horas y solo se puede usar una vez.
      </p>

      <a href="/acceso" className="block text-center text-sm text-brand-700 underline">
        Ya tengo acceso
      </a>
    </main>
  );
}
