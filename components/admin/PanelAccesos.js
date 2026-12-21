"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { linkWhatsapp } from "@/components/leads/UiLead";

const TIPOS = {
  agente: "Agente",
  cliente: "Cliente",
  inversionista: "Inversionista"
};

function estado(p) {
  if (p.vinculado) return ["Tiene acceso", "bg-emerald-50 text-emerald-700 ring-emerald-200"];
  if (!p.activo) return ["Inactivo", "bg-slate-100 text-slate-500 ring-slate-200"];
  if (p.invitacionId) return ["Invitación enviada", "bg-amber-50 text-amber-700 ring-amber-200"];
  if (!p.email) return ["Falta correo", "bg-red-50 text-red-700 ring-red-200"];
  return ["Sin acceso", "bg-slate-50 text-slate-600 ring-slate-200"];
}

function hora(iso) {
  return new Date(iso).toLocaleString("es-BO", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    timeZone: "America/La_Paz"
  });
}

export default function PanelAccesos({ personas }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(null);
  const [enlace, setEnlace] = useState(null);

  async function enviar(cuerpo, clave) {
    if (ocupado) return null;
    setOcupado(clave);
    try {
      const respuesta = await fetch("/api/admin/accesos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo)
      });
      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        if (datos.codigo === "verificar") {
          toast.error(datos.error, {
            action: { label: "Mi acceso", onClick: () => window.location.assign("/acceso?seleccionar=1") }
          });
          return null;
        }
        throw new Error(datos.error || "No se pudo completar");
      }
      return datos;
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo completar");
      return null;
    } finally {
      setOcupado(null);
    }
  }

  async function invitar(p) {
    const datos = await enviar({ accion: "invitar", tipo: p.tipo, id: p.id }, "i" + p.tipo + p.id);
    if (!datos) return;
    const texto =
      `Hola ${datos.nombre}, te invitamos a ver tu información en nuestro sistema. ` +
      `Abre este enlace y entra con tu cuenta de Google (${datos.email}). ` +
      `Vence en 24 horas:\n${datos.enlace}`;
    setEnlace({
      nombre: datos.nombre,
      enlace: datos.enlace,
      texto,
      whatsapp: linkWhatsapp(p.telefono, texto) ||
        `https://wa.me/?text=${encodeURIComponent(texto)}`
    });
    router.refresh();
  }

  async function anular(p) {
    if (!window.confirm(`¿Anular la invitación de ${p.nombre}?`)) return;
    const datos = await enviar({ accion: "anular", id: p.invitacionId }, "a" + p.invitacionId);
    if (!datos) return;
    toast.success("Invitación anulada");
    router.refresh();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace.texto);
      toast.success("Mensaje copiado");
    } catch {
      toast.error("No se pudo copiar. Mantén presionado el enlace para copiarlo.");
    }
  }

  return (
    <div className="space-y-4">
      {enlace && (
        <section className="card space-y-3 ring-2 ring-emerald-200">
          <h3 className="font-semibold">Invitación lista para {enlace.nombre}</h3>
          <p className="text-sm text-slate-600">
            Envíala ahora: por seguridad, este enlace no se vuelve a mostrar.
          </p>
          <p className="break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{enlace.enlace}</p>
          <div className="flex flex-wrap gap-2">
            <a href={enlace.whatsapp} target="_blank" rel="noreferrer noopener" className="btn-primary px-4 py-2 text-sm">
              Enviar por WhatsApp
            </a>
            <button type="button" onClick={copiar} className="btn-ghost px-4 py-2 text-sm">
              Copiar mensaje
            </button>
            <button type="button" onClick={() => setEnlace(null)} className="btn-ghost px-4 py-2 text-sm">
              Cerrar
            </button>
          </div>
        </section>
      )}

      <section className="card divide-y divide-slate-100 p-0">
        {personas.length === 0 && (
          <p className="p-5 text-sm text-slate-500">No hay agentes, clientes ni inversionistas registrados.</p>
        )}
        {personas.map(p => {
          const [texto, color] = estado(p);
          return (
            <div key={p.tipo + p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{p.nombre}</p>
                <p className="truncate text-xs text-slate-500">
                  {TIPOS[p.tipo]} · {p.email || "sin correo"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>
                  {texto}{p.invitacionId && p.vence ? ` · vence ${hora(p.vence)}` : ""}
                </span>
                {!p.vinculado && p.activo && p.email && !p.invitacionId && (
                  <button type="button" onClick={() => invitar(p)} disabled={Boolean(ocupado)}
                    className="btn-primary px-3 py-1.5 text-sm">
                    {ocupado === "i" + p.tipo + p.id ? "Creando..." : "Invitar"}
                  </button>
                )}
                {p.invitacionId && (
                  <button type="button" onClick={() => anular(p)} disabled={Boolean(ocupado)}
                    className="btn-ghost px-3 py-1.5 text-sm">
                    Anular
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
