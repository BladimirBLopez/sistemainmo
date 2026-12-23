"use client";

import { useEffect, useRef, useState } from "react";
import { LuCopy, LuExternalLink } from "react-icons/lu";
import { enviarCodigo } from "@/lib/mfa-cliente";
import CampoCodigo, { CasillaRecordar, leerCodigo } from "@/components/seguridad/CampoCodigo";
import CodigosRespaldo from "@/components/seguridad/CodigosRespaldo";

function Paso({ numero, titulo, children }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
        {numero}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium text-slate-800">{titulo}</p>
        {children}
      </div>
    </li>
  );
}

// Activar la app de códigos: QR (o enlace en el celular), primer
// código y, al final, los 10 códigos de respaldo.
// pidePassword: primera vez en una cuenta con contraseña.
// inicial: datos ya pedidos (desde Seguridad, tras confirmar).
// crearRespaldo: al terminar, crea y muestra los códigos de respaldo.
// encabezado(etapa): título de cada etapa ("clave", "escanear", "respaldo").
export default function ActivarApp({ pidePassword = false, mostrarRecordar = false, inicial = null, crearRespaldo = true, encabezado, alListo, textoListo }) {
  const [etapa, setEtapa] = useState(inicial ? "escanear" : pidePassword ? "clave" : "cargando");
  const [app, setApp] = useState(inicial);
  const [codigo, setCodigo] = useState("");
  const [codigos, setCodigos] = useState(null);
  const [recordar, setRecordar] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const iniciado = useRef(false);

  async function iniciar(password = null) {
    setOcupado(true);
    setError("");

    try {
      setApp(await enviarCodigo("iniciar_app", password ? { password } : {}));
      setEtapa("escanear");
    } catch {
      setError(pidePassword
        ? "La contraseña no es correcta. Revísala e intenta de nuevo."
        : "No pudimos empezar. Si entraste hace más de 10 minutos, sal y vuelve a entrar.");
      if (!pidePassword) setEtapa("error");
    }
    setOcupado(false);
  }

  useEffect(() => {
    if (inicial || pidePassword || iniciado.current) return;
    iniciado.current = true;
    iniciar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function activar(evento) {
    evento.preventDefault();
    if (ocupado) return;

    const escrito = leerCodigo(evento.currentTarget);
    setOcupado(true);
    setError("");

    try {
      await enviarCodigo("confirmar_app", { codigo: escrito, recordar: mostrarRecordar && recordar });
    } catch {
      setError("Código incorrecto. Escribe el que se ve ahora en la app (cambia cada 30 segundos).");
      setCodigo("");
      setOcupado(false);
      return;
    }

    if (!crearRespaldo) {
      await alListo();
      return;
    }

    try {
      const r = await enviarCodigo("respaldo");
      setCodigos(r.codigos);
      setEtapa("respaldo");
      setOcupado(false);
    } catch {
      await alListo();
    }
  }

  async function copiarClave() {
    try {
      await navigator.clipboard.writeText(app.clave.replace(/\s/g, ""));
    } catch {}
  }

  const titulo = encabezado?.(etapa);

  if (etapa === "clave") {
    return (
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        iniciar(new FormData(e.currentTarget).get("password"));
      }}>
        {titulo}
        <p className="text-sm text-slate-600">Por seguridad, escribe tu contraseña antes de empezar.</p>
        <input name="password" type="password" required autoComplete="current-password"
          placeholder="Tu contraseña actual" aria-label="Contraseña actual" className="input" />
        {error && <p role="alert" className="alert alert-bad">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={ocupado}>
          {ocupado ? "Revisando..." : "Continuar"}
        </button>
      </form>
    );
  }

  if (etapa === "cargando" || etapa === "error") {
    return error
      ? <p role="alert" className="alert alert-bad">{error}</p>
      : <p className="py-8 text-center text-sm text-slate-500">Preparando tu código...</p>;
  }

  if (etapa === "respaldo") {
    return (
      <div className="space-y-4">
        {titulo ?? <p className="font-semibold text-slate-900">Ahora guarda tus códigos de respaldo</p>}
        <CodigosRespaldo codigos={codigos} alListo={alListo} textoListo={textoListo} />
      </div>
    );
  }

  return (
    <form onSubmit={activar} className="space-y-5">
      {titulo}
      <ol className="space-y-5">
        <Paso numero={1} titulo="Instala una app de códigos en tu celular">
          <p className="text-sm text-slate-600">
            Google Authenticator o Microsoft Authenticator. Son gratis, en Play Store o App Store.
          </p>
        </Paso>

        <Paso numero={2} titulo="Agrega tu cuenta en la app">
          <a href={app.enlace} className="btn-secondary w-full sm:hidden">
            <LuExternalLink size={16} aria-hidden="true" /> Agregar a mi app de códigos
          </a>
          <div className="hidden items-center gap-4 sm:flex">
            <div className="h-36 w-36 shrink-0 rounded-xl bg-white p-2 ring-1 ring-slate-200 [&>svg]:h-full [&>svg]:w-full"
              role="img" aria-label="Código QR para la app de códigos"
              dangerouslySetInnerHTML={{ __html: app.qr }} />
            <p className="text-sm text-slate-600">En la app toca <b>+</b> y luego <b>Escanear código QR</b>. Apunta la cámara a este cuadro.</p>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-brand-700">¿No puedes escanear? Escribe esta clave</summary>
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 p-2">
              <code className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-800">{app.clave}</code>
              <button type="button" onClick={copiarClave} className="btn-ghost btn-sm" aria-label="Copiar clave">
                <LuCopy size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">En la app elige “Ingresar clave de configuración” y pega esta clave.</p>
          </details>
        </Paso>

        <Paso numero={3} titulo="Escribe el código de 6 números que muestra la app">
          <CampoCodigo valor={codigo} alCambiar={setCodigo} autoFocus={false} />
        </Paso>
      </ol>

      {mostrarRecordar && <CasillaRecordar valor={recordar} alCambiar={setRecordar} />}

      {error && <p role="alert" className="alert alert-bad">{error}</p>}

      <button type="submit" className="btn-primary w-full" disabled={ocupado}>
        {ocupado ? "Activando..." : "Activar"}
      </button>
    </form>
  );
}
