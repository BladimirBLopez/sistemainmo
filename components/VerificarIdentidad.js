"use client";

import { useState } from "react";
import { LuFingerprint, LuLock, LuSmartphone } from "react-icons/lu";
import { ejecutarMfa } from "@/lib/mfa-cliente";
import BotonSalir from "@/components/BotonSalir";
import Marca from "@/components/panel/Marca";
import FormaConfirmar from "@/components/seguridad/FormaConfirmar";
import ActivarApp from "@/components/seguridad/ActivarApp";
import { CasillaRecordar } from "@/components/seguridad/CampoCodigo";

const entrar = () => window.location.replace("/admin");

function Cabecera({ titulo, texto }) {
  return (
    <div>
      <h1 className="page-title">{titulo}</h1>
      {texto && <p className="mt-2 text-sm text-slate-600">{texto}</p>}
    </div>
  );
}

const TITULOS_APP = {
  clave: <Cabecera titulo="Activa la app de códigos" />,
  escanear: <Cabecera titulo="Activa la app de códigos" />,
  respaldo: <Cabecera titulo="Guarda tus códigos de respaldo" />
};

const OPCIONES = [
  {
    id: "app",
    Icono: LuSmartphone,
    titulo: "App de códigos",
    etiqueta: "Recomendado",
    texto: "Funciona en computadora y celular. Usa Google Authenticator o Microsoft Authenticator (gratis)."
  },
  {
    id: "huella",
    Icono: LuFingerprint,
    titulo: "Huella de este celular",
    texto: "Solo sirve en el celular donde la actives."
  }
];

// Primera vez con la huella: activarla y confirmar.
function ActivarHuella({ pidePassword }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [recordar, setRecordar] = useState(true);

  async function activar(evento) {
    evento.preventDefault();
    if (ocupado) return;

    const password = new FormData(evento.currentTarget).get("password") || null;
    setOcupado(true);
    setError("");

    try {
      await ejecutarMfa("registrar_factor", { password });
      await ejecutarMfa("verificar_factor", { recordar });
      entrar();
    } catch (fallo) {
      setError(
        fallo.message === "NO_DISPONIBLE"
          ? "Este navegador no permite usar la huella. Elige la app de códigos."
          : fallo.message === "CANCELADO"
            ? "Se canceló la confirmación. Puedes intentarlo de nuevo."
            : "No se pudo activar. Intenta de nuevo."
      );
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={activar} className="space-y-4">
      <p className="text-sm text-slate-600">Usa la huella o el bloqueo de pantalla de este celular.</p>
      {pidePassword && (
        <input name="password" type="password" required autoComplete="current-password"
          placeholder="Tu contraseña actual" aria-label="Contraseña actual" className="input" />
      )}
      <CasillaRecordar valor={recordar} alCambiar={setRecordar} />
      {error && <p role="alert" className="alert alert-bad">{error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={ocupado}>
        {ocupado ? "Esperando tu huella..." : "Activar y entrar"}
      </button>
    </form>
  );
}

// Primera vez: elegir cómo confirmar.
function PrimeraVez({ nombre, pidePassword, recienEntro }) {
  const [eleccion, setEleccion] = useState("app");
  const [paso, setPaso] = useState("elegir");

  const bienvenida = (
    <Cabecera titulo="Protege tu acceso"
      texto={`${nombre}, eres administrador. Elige cómo confirmar que eres tú cada vez que entres. Solo se configura una vez.`} />
  );

  if (!pidePassword && !recienEntro) {
    return (
      <>
        {bienvenida}
        <p className="alert alert-warn">
          Por seguridad, esto se activa en los 10 minutos siguientes a entrar con Google. Sal y vuelve a entrar.
        </p>
      </>
    );
  }

  if (paso === "app") {
    return (
      <ActivarApp pidePassword={pidePassword} mostrarRecordar encabezado={etapa => TITULOS_APP[etapa]}
        alListo={entrar} textoListo="Entrar al panel" />
    );
  }

  if (paso === "huella") {
    return (
      <>
        <Cabecera titulo="Activa tu huella" />
        <ActivarHuella pidePassword={pidePassword} />
      </>
    );
  }

  return (
    <div className="space-y-4">
      {bienvenida}
      <fieldset className="space-y-2">
        <legend className="sr-only">Forma de confirmar</legend>
        {OPCIONES.map(({ id, Icono, titulo, etiqueta, texto }) => (
          <label key={id}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${eleccion === id ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300"}`}>
            <input type="radio" name="forma" value={id} checked={eleccion === id}
              onChange={() => setEleccion(id)} className="sr-only" />
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${eleccion === id ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-500"}`}>
              <Icono size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                {titulo}
                {etiqueta && <span className="badge badge-ok">{etiqueta}</span>}
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">{texto}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <button type="button" className="btn-primary w-full" onClick={() => setPaso(eleccion)}>
        Continuar
      </button>
    </div>
  );
}

// Paso 2 del ingreso del administrador (como Google o un banco):
// confirmar con el código de la app, la huella o un código de
// respaldo. Sin ningún método todavía: elegir y activar uno.
export default function VerificarIdentidad({ nombre, tieneFactor, metodos, pidePassword, recienEntro }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Marca etiqueta="Administración" />

      <div className="card mt-4 space-y-5 !p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <LuLock size={20} aria-hidden="true" />
        </span>

        {tieneFactor ? (
          <>
            <Cabecera titulo="Confirma que eres tú" />
            <FormaConfirmar metodos={metodos} mostrarRecordar alListo={entrar} />
          </>
        ) : (
          <PrimeraVez nombre={nombre} pidePassword={pidePassword} recienEntro={recienEntro} />
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <a href="/acceso?seleccionar=1" className="font-medium text-slate-600 hover:text-brand-800">
          Entrar sin el panel
        </a>
        <BotonSalir compacto />
      </div>
    </main>
  );
}
