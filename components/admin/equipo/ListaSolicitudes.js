"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Vacio } from "@/components/ui";
import { enlaceWhatsapp } from "@/lib/formato";
import { ofrecerAviso } from "@/components/admin/avisoAcceso";
import { accionEquipo } from "./accionEquipo";
import { EMPRESA } from "@/lib/empresa";

const TIPO = {
  asesor: "Quiere ser asesor",
  inversionista: "Quiere invertir"
};

// Solicitudes de "Trabaja con nosotros" (y las de inversión que
// llegaron con el formulario anterior).
// Aprobar crea su ficha ya unida a su cuenta de Google: la
// persona solo vuelve a entrar y ve su espacio.
export default function ListaSolicitudes({ solicitudes }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");

  async function resolver(accion, s) {
    if (ocupado) return;
    if (accion === "rechazar" && !window.confirm(`¿Rechazar la solicitud de ${s.nombre}?`)) return;

    setOcupado(accion + s.id);
    try {
      const r = await accionEquipo({ accion, id: s.id });
      if (accion === "aprobar") {
        toast.success(s.tipo === "asesor" ? "Asesor habilitado" : "Inversionista habilitado");
        ofrecerAviso(r.aviso);
      } else {
        toast.success("Solicitud rechazada");
      }
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message);
    } finally {
      setOcupado("");
    }
  }

  if (solicitudes.length === 0) {
    return (
      <Vacio
        titulo="No hay solicitudes por revisar."
        texto="Cuando alguien postule en “Trabaja con nosotros”, aparecerá aquí y te avisaremos en la campana."
      />
    );
  }

  return (
    <ul className="space-y-3">
      {solicitudes.map(s => (
        <li key={s.id} className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900">{s.nombre}</p>
              <p className="text-xs text-slate-500">
                {s.email} · {s.telefono} · {s.fecha.split("-").reverse().join("/")}
              </p>
            </div>
            <span className="badge-gold text-[11px]">{TIPO[s.tipo]}</span>
          </div>

          {s.detalle && (
            <ul className="space-y-0.5 text-sm text-slate-600">
              {s.detalle.split(" | ").map((linea, i) => <li key={i}>{linea}</li>)}
            </ul>
          )}

          <p className="text-xs text-slate-500">Cuenta de Google verificada.</p>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={Boolean(ocupado)} onClick={() => resolver("aprobar", s)}
              className="btn-primary btn-sm">
              {ocupado === "aprobar" + s.id ? "Aprobando…" : "Aprobar"}
            </button>
            <a href={enlaceWhatsapp(s.telefono, `Hola ${s.nombre}, te escribimos de ${EMPRESA.nombre} por tu solicitud.`)}
              target="_blank" rel="noreferrer noopener" className="btn-ghost btn-sm">
              Escribir por WhatsApp
            </a>
            <button type="button" disabled={Boolean(ocupado)} onClick={() => resolver("rechazar", s)}
              className="btn-ghost btn-sm text-slate-500">
              Rechazar
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
