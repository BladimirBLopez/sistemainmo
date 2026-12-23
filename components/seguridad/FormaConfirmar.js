"use client";

import { useState } from "react";
import { LuFingerprint, LuKeyRound, LuSmartphone } from "react-icons/lu";
import { ejecutarMfa, enviarCodigo } from "@/lib/mfa-cliente";
import CampoCodigo, { CasillaRecordar, leerCodigo } from "@/components/seguridad/CampoCodigo";

const FORMAS = {
  app: {
    Icono: LuSmartphone,
    enlace: "Usar la app de códigos",
    texto: "Escribe el código de 6 números que ves ahora en tu app de códigos."
  },
  huella: {
    Icono: LuFingerprint,
    enlace: "Usar mi huella o llave",
    texto: "Confirma con la huella o el bloqueo de pantalla del celular donde la activaste."
  },
  respaldo: {
    Icono: LuKeyRound,
    enlace: "Usar un código de respaldo",
    texto: "Escribe uno de tus códigos de respaldo. Cada código sirve una sola vez."
  }
};

const ERRORES = {
  CANCELADO: "Se canceló la confirmación. Puedes intentarlo de nuevo.",
  NO_DISPONIBLE: "Este navegador no permite usar la huella. Usa la app de códigos o un código de respaldo."
};

const errorDe = (forma, fallo) =>
  ERRORES[fallo?.message] ||
  (forma === "huella"
    ? "No se pudo confirmar con la huella. Intenta de nuevo."
    : "Código incorrecto o vencido. Escribe el que se ve ahora. Si fallas varias veces, espera 15 minutos.");

// Confirmar la identidad con lo que la persona tenga activo:
// app de códigos (lo normal en computadora), huella o un código
// de respaldo. Se usa al entrar y antes de un cambio delicado.
export default function FormaConfirmar({ metodos, mostrarRecordar = false, alListo, textoBoton = "Confirmar" }) {
  const disponibles = [
    metodos.app && "app",
    metodos.huellas > 0 && "huella",
    metodos.respaldo > 0 && "respaldo"
  ].filter(Boolean);

  const [forma, setForma] = useState(disponibles[0] || "huella");
  const [codigo, setCodigo] = useState("");
  const [recordar, setRecordar] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  function cambiarForma(nueva) {
    setForma(nueva);
    setCodigo("");
    setError("");
  }

  async function confirmar(evento) {
    evento.preventDefault();
    if (ocupado) return;

    const escrito = forma === "huella" ? null : leerCodigo(evento.currentTarget, forma);
    setOcupado(true);
    setError("");

    try {
      const recordarEste = mostrarRecordar && recordar;
      if (forma === "huella") {
        await ejecutarMfa("verificar_factor", { recordar: recordarEste });
      } else {
        await enviarCodigo("verificar", { codigo: escrito, recordar: recordarEste });
      }
      await alListo();
    } catch (fallo) {
      setError(errorDe(forma, fallo));
      setCodigo("");
      setOcupado(false);
    }
  }

  const { texto } = FORMAS[forma];
  const otras = disponibles.filter(f => f !== forma);

  return (
    <form onSubmit={confirmar} className="space-y-4">
      <p className="text-sm text-slate-600">{texto}</p>

      {forma !== "huella" && (
        <CampoCodigo key={forma} tipo={forma} valor={codigo} alCambiar={setCodigo} />
      )}

      {forma === "huella" && !metodos.app && (
        <p className="alert alert-info">
          ¿Estás en una computadora? Entra una vez desde el celular de tu huella y activa la app de códigos en <b>Seguridad</b>. Así podrás entrar desde cualquier computadora.
        </p>
      )}

      {mostrarRecordar && <CasillaRecordar valor={recordar} alCambiar={setRecordar} />}

      {error && <p role="alert" className="alert alert-bad">{error}</p>}

      <button type="submit" className="btn-primary w-full" disabled={ocupado}>
        {ocupado
          ? forma === "huella" ? "Esperando tu huella..." : "Confirmando..."
          : forma === "huella" ? "Confirmar con mi huella" : textoBoton}
      </button>

      {otras.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <p className="mb-1 text-xs text-slate-500">¿No tienes eso a mano?</p>
          {otras.map(f => {
            const { Icono, enlace } = FORMAS[f];
            return (
              <button key={f} type="button" onClick={() => cambiarForma(f)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm font-medium text-brand-700 hover:bg-brand-50">
                <Icono size={16} aria-hidden="true" /> {enlace}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}
