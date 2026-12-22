"use client";

import { useState } from "react";
import { toast } from "sonner";
import { LuCopy, LuKeyRound, LuMessageCircle, LuRefreshCw } from "react-icons/lu";
import HojaInferior from "@/components/HojaInferior";
import { generarClaveProvisoria } from "@/lib/clave-provisoria";
import { mensajeAcceso } from "@/components/admin/avisoAcceso";
import { accionEquipo } from "./accionEquipo";

// Campo de contraseña provisoria con boton para generar otra.
export function CampoProvisoria({ valor, alCambiar, id = "clave" }) {
  return (
    <div>
      <label htmlFor={id} className="label">Contraseña provisoria</label>
      <div className="flex gap-2">
        <input id={id} value={valor} onChange={e => alCambiar(e.target.value)} required minLength={15} maxLength={72}
          autoComplete="off" spellCheck={false} className="input tracking-wide" />
        <button type="button" onClick={() => alCambiar(generarClaveProvisoria())}
          aria-label="Generar otra contraseña" title="Generar otra"
          className="btn-ghost shrink-0 !px-3"><LuRefreshCw size={16} aria-hidden="true" /></button>
      </div>
      <p className="help">Mínimo 15 caracteres. La persona la cambiará por una suya al entrar.</p>
    </div>
  );
}

// Datos de acceso listos para enviar por WhatsApp o copiar.
export function EntregaAcceso({ persona, clave, alTerminar }) {
  const aviso = mensajeAcceso({ ...persona, clave });

  async function copiar() {
    try {
      await navigator.clipboard.writeText(aviso.texto);
      toast.success("Mensaje copiado");
    } catch {
      toast.error("No se pudo copiar. Selecciona el texto y cópialo.");
    }
  }

  return (
    <div className="space-y-4">
      <p role="status" className="alert alert-ok">
        Acceso listo para {persona.nombre}. Envíale sus datos para que entre.
      </p>
      <dl className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-slate-500">Entra en</dt><dd className="font-medium text-slate-900">sistemainmo.vercel.app/acceso</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-slate-500">Correo</dt><dd className="truncate font-medium text-slate-900">{persona.email}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-slate-500">Contraseña</dt><dd className="font-mono font-semibold text-slate-900">{clave}</dd></div>
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">
        <a href={aviso.whatsapp} target="_blank" rel="noopener noreferrer" className="btn-primary">
          <LuMessageCircle size={16} aria-hidden="true" /> Enviar por WhatsApp
        </a>
        <button type="button" onClick={copiar} className="btn-ghost">
          <LuCopy size={16} aria-hidden="true" /> Copiar mensaje
        </button>
      </div>
      {alTerminar && (
        <button type="button" onClick={alTerminar} className="btn-ghost w-full">Listo</button>
      )}
    </div>
  );
}

// Boton "Contraseña": le da (o le cambia) la contraseña a alguien
// del sistema y deja enviarle sus datos. Sirve tambien cuando la olvido.
// persona: { nombre, email, telefono, tipo }.
export default function DarClave({ persona, className = "btn-ghost btn-sm" }) {
  const [abierta, setAbierta] = useState(false);
  const [clave, setClave] = useState("");
  const [lista, setLista] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  function abrir() {
    setClave(generarClaveProvisoria());
    setLista(false);
    setError("");
    setAbierta(true);
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setError("");
    try {
      await accionEquipo({ accion: "dar_clave", nombre: persona.nombre, email: persona.email, clave });
      setLista(true);
    } catch (fallo) {
      setError(fallo.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <button type="button" onClick={abrir} className={className}>
        <LuKeyRound size={14} aria-hidden="true" /> Contraseña
      </button>
      <HojaInferior abierta={abierta} alCerrar={() => setAbierta(false)} titulo="Contraseña para entrar">
        {lista ? (
          <EntregaAcceso persona={persona} clave={clave} alTerminar={() => setAbierta(false)} />
        ) : (
          <form onSubmit={guardar} className="space-y-4">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{persona.nombre}</span> podrá entrar con{" "}
              <span className="font-medium text-slate-900">{persona.email}</span> y esta contraseña.
              Si ya tenía una, la anterior deja de servir y se cierran sus sesiones.
            </p>
            <CampoProvisoria valor={clave} alCambiar={setClave} />
            {error && <p role="alert" className="alert alert-bad text-sm">{error}</p>}
            <button type="submit" disabled={ocupado} className="btn-primary w-full">
              {ocupado ? "Guardando…" : "Guardar contraseña"}
            </button>
          </form>
        )}
      </HojaInferior>
    </>
  );
}
