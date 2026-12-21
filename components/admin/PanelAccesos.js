"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { mensajeAcceso, ofrecerAviso } from "@/components/admin/avisoAcceso";

const TIPOS = {
  agente: "Asesor",
  cliente: "Cliente",
  inversionista: "Inversionista"
};

const SOLICITUD = {
  inversion: "Quiere invertir",
  postulacion: "Quiere ser asesor"
};

function fecha(iso) {
  return new Date(iso).toLocaleDateString("es-BO", {
    day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/La_Paz"
  });
}

function estado(p) {
  if (!p.activo) return ["Inactivo", "badge-neutral"];
  if (p.vinculado) {
    return [p.ultimoAcceso ? `Activo · entró ${fecha(p.ultimoAcceso)}` : "Activo", "badge-ok"];
  }
  if (!p.email) return ["Falta correo", "badge-bad"];
  return ["Esperando su primer ingreso", "badge-warn"];
}

export default function PanelAccesos({ personas, solicitudes }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");

  async function resolver(accion, s) {
    if (ocupado) return;
    if (accion === "rechazar" && !window.confirm(`¿Rechazar la solicitud de ${s.nombre}?`)) return;

    setOcupado(accion + s.id);
    try {
      const respuesta = await fetch("/api/admin/accesos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion, id: s.id })
      });
      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new Error(datos.error || "No se pudo completar");

      if (accion === "aprobar") {
        toast.success(s.origen_detalle === "inversion" ? "Inversionista registrado" : "Asesor registrado");
        ofrecerAviso(datos.aviso);
      } else {
        toast.success("Solicitud rechazada");
      }
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo completar");
    } finally {
      setOcupado("");
    }
  }

  return (
    <div className="space-y-6">
      {solicitudes.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-bold text-slate-900">
            Solicitudes por revisar ({solicitudes.length})
          </h3>
          {solicitudes.map(s => (
            <article key={s.id} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{s.nombre}</p>
                  <p className="text-xs text-slate-500">{s.email || "sin correo"} · {s.telefono} · {s.fecha}</p>
                </div>
                <span className="badge-warn text-[10px]">{SOLICITUD[s.origen_detalle]}</span>
              </div>
              {s.mensaje && <p className="text-sm text-slate-600">{s.mensaje}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={Boolean(ocupado) || !s.email}
                  onClick={() => resolver("aprobar", s)} className="btn-primary px-4 py-2 text-sm">
                  {ocupado === "aprobar" + s.id ? "Aprobando..." : "Aprobar"}
                </button>
                <button type="button" disabled={Boolean(ocupado)}
                  onClick={() => resolver("rechazar", s)} className="btn-ghost px-4 py-2 text-sm">
                  Rechazar
                </button>
                <a href={`/admin/leads/${s.id}`} className="btn-ghost px-4 py-2 text-sm">Ver detalle</a>
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="card divide-y divide-slate-100 p-0">
        {personas.length === 0 && (
          <p className="p-5 text-sm text-slate-500">No hay asesores, clientes ni inversionistas registrados.</p>
        )}
        {personas.map(p => {
          const [texto, clase] = estado(p);
          const esperando = p.activo && !p.vinculado && p.email;
          return (
            <div key={p.tipo + p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{p.nombre}</p>
                <p className="truncate text-xs text-slate-500">
                  {TIPOS[p.tipo]} · {p.email || "sin correo"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={clase + " text-[11px]"}>{texto}</span>
                {esperando && (
                  <a href={mensajeAcceso(p).whatsapp} target="_blank" rel="noreferrer noopener"
                    className="btn-ghost px-3 py-1.5 text-sm">
                    Avisar por WhatsApp
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
